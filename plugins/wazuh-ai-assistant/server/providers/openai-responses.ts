import { randomUUID } from 'crypto';
import {
  CanonicalToolChoice,
  ChatMessage,
  StreamEvent,
  StreamUsage,
  ToolCall,
  ToolSpec,
} from '../../common/types';
import { sanitizeProviderErrorBody } from './retry';
import {
  iterateSseLines,
  PROVIDER_STREAM_TRUNCATED_MESSAGE,
} from './sse-utils';
import {
  ChatStreamOptions,
  ProviderStreamEvent,
  describeConnectionError,
} from './types';
import { widenNumericTypes } from './wire-schema';

/**
 * OpenAI Responses API support for the `openai_compatible` adapter (openai-compatible.ts).
 *
 * Why it exists: OpenAI's reasoning models reject function tools on `/chat/completions`
 * (HTTP 400, `param: "reasoning_effort"`, "use /v1/responses or set reasoning_effort to 'none'").
 * Measured on 2026-12-21 with the tool request the assistant sends: the GPT-6 family (sol, terra,
 * luna, astra) and gpt-5.6-sol fail, while gpt-5.5, gpt-5.4-mini and gpt-4.1-mini still accept it.
 * The failing set is not a model-name pattern, so the endpoint is not chosen by model name: every
 * model on OpenAI's own API uses `/responses`, which all of them accept with the same request
 * body, and any other endpoint moves to `/responses` only after rejecting a request that way. See
 * openai-wire-format.ts.
 */

/** Host of OpenAI's own API, known to serve `/responses` for every model. */
const OPENAI_API_HOST = 'api.openai.com';

/**
 * Key of `ChatMessage.vendorExtras` holding the encrypted reasoning items of a tool round. With
 * `store: false` OpenAI keeps no state between requests, so the reasoning the model did before a
 * tool call is lost unless it is sent back with the call. Measured: sending it back keeps the
 * follow-up answer short (26 vs 100 output tokens on the same question). Message-level extras live
 * only in the server's tool loop for the current turn (server/routes/chat.ts builds the assistant
 * message from `messageVendorExtras`): they are never sent to the browser nor stored with the
 * conversation, unlike `ToolCall.vendorExtras`.
 */
export const RESPONSES_REASONING_EXTRA = 'openaiResponsesReasoning';

/**
 * Key of `ChatMessage.vendorExtras` holding the `phase` the model gave its text in a tool round:
 * `commentary` for a preamble before a tool call, `final_answer` for the answer. OpenAI asks to
 * send it back unchanged when assistant history is replayed by hand, as here with `store: false`:
 * "Missing or dropped `phase` can cause preambles to be treated as final answers" (reasoning
 * guide, phase parameter). Only a phase the provider itself sent is replayed, so an endpoint or
 * model that does not use the field never receives it. Same lifetime as
 * `RESPONSES_REASONING_EXTRA`: the current turn's tool loop only.
 */
export const RESPONSES_PHASE_EXTRA = 'openaiResponsesPhase';

/** True when the configured base URL is OpenAI's own API, which this adapter talks to through
 * `/responses` instead of `/chat/completions`. An unparseable URL is left to the Chat Completions
 * path, whose URL guard reports it. */
export function usesOpenAiResponses(baseUrl: string): boolean {
  try {
    return new URL(baseUrl).hostname.toLowerCase() === OPENAI_API_HOST;
  } catch {
    return false;
  }
}

/** One encrypted reasoning item, as `/responses` streams it and accepts it back as input. */
// A type alias, not an interface: only an alias is assignable to the `Record<string, unknown>`
// input items it is sent among.
type ReasoningItem = {
  type: 'reasoning';
  encrypted_content: string;
  summary: unknown[];
};

function isReasoningItem(value: unknown): value is ReasoningItem {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as ReasoningItem).type === 'reasoning' &&
    typeof (value as ReasoningItem).encrypted_content === 'string'
  );
}

/** Maps one canonical message onto `/responses` input items: a tool call becomes a
 * `function_call` item, its result a `function_call_output` item, everything else a plain
 * role/content message. */
function toResponsesInput(
  message: ChatMessage,
): Array<Record<string, unknown>> {
  if (message.role === 'tool') {
    return [
      {
        type: 'function_call_output',
        call_id: message.toolCallId,
        output: message.content,
      },
    ];
  }
  if (message.role === 'assistant' && message.toolCalls?.length) {
    const reasoning = message.vendorExtras?.[RESPONSES_REASONING_EXTRA];
    const phase = message.vendorExtras?.[RESPONSES_PHASE_EXTRA];
    return [
      ...(Array.isArray(reasoning) ? reasoning.filter(isReasoningItem) : []),
      ...(message.content
        ? [
            {
              role: 'assistant',
              ...(typeof phase === 'string' ? { phase } : {}),
              content: message.content,
            },
          ]
        : []),
      ...message.toolCalls.map(call => ({
        type: 'function_call',
        call_id: call.id,
        name: call.name,
        arguments: JSON.stringify(call.arguments),
      })),
    ];
  }
  if (message.role === 'assistant' && !message.content) {
    // An empty assistant message carries nothing, and `/responses` rejects empty content.
    return [];
  }
  return [{ role: message.role, content: message.content }];
}

function toResponsesTools(tools: ToolSpec[]): Array<Record<string, unknown>> {
  return tools.map(tool => ({
    type: 'function',
    name: tool.name,
    description: tool.description,
    parameters: widenNumericTypes(tool.parameters),
    // `/responses` makes function tools strict by default, which requires every property to be
    // listed as required. The assistant's tools have optional parameters, so keep them non-strict,
    // the behavior they have on Chat Completions.
    strict: false,
  }));
}

function toResponsesToolChoice(choice: CanonicalToolChoice): unknown {
  return typeof choice === 'string'
    ? choice
    : { type: 'function', name: choice.name };
}

/** The `/responses` request body for one `chatStream` call. */
export function buildResponsesBody(
  model: string,
  messages: ChatMessage[],
  options: ChatStreamOptions | undefined,
  includeTemperature: boolean,
): Record<string, unknown> {
  const body: Record<string, unknown> = {
    model,
    stream: true,
    // Do not keep the conversation on OpenAI's side: Chat Completions does not either, and the
    // assistant resends the whole history on every request anyway.
    store: false,
    // Needed to resend the model's reasoning with a tool result (see RESPONSES_REASONING_EXTRA).
    // Accepted by models that do not reason too (checked with gpt-4.1-mini).
    include: ['reasoning.encrypted_content'],
    input: messages.flatMap(toResponsesInput),
  };
  // Same rule as the Chat Completions body: `undefined` means omit, `0` is a real value, and
  // `includeTemperature` is false once the model is known to reject the parameter
  // (temperature-fallback.ts; the GPT-6 models do).
  if (includeTemperature && options?.temperature !== undefined) {
    body.temperature = options.temperature;
  }
  if (options?.tools?.length) {
    body.tools = toResponsesTools(options.tools);
    body.tool_choice = toResponsesToolChoice(options.toolChoice ?? 'auto');
    body.parallel_tool_calls = false;
  }
  return body;
}

/** The subset of a `/responses` output item this adapter reads. */
interface OutputItem {
  type?: string;
  call_id?: string;
  name?: string;
  arguments?: string;
  encrypted_content?: string;
  phase?: string;
}

/** The subset of a `/responses` stream event this adapter reads. */
interface ResponsesStreamEvent {
  type?: string;
  delta?: string;
  item?: OutputItem;
  message?: string;
  response?: {
    error?: { message?: string } | null;
    usage?: { input_tokens?: number; output_tokens?: number } | null;
  };
}

/** Turns the function calls of one response into `tool_call` events, in output order. The round's
 * reasoning rides on the first one (see RESPONSES_REASONING_EXTRA). Malformed arguments end the
 * round with an error instead, as on Chat Completions: the chat route owns the retry. */
function toToolCallEvents(
  calls: OutputItem[],
  reasoning: ReasoningItem[],
  phase: string | undefined,
): StreamEvent[] {
  const roundExtras: Record<string, unknown> = {
    ...(reasoning.length ? { [RESPONSES_REASONING_EXTRA]: reasoning } : {}),
    ...(phase ? { [RESPONSES_PHASE_EXTRA]: phase } : {}),
  };
  const events: StreamEvent[] = [];
  for (const call of calls) {
    const name = call.name ?? '';
    let parsedArguments: unknown;
    try {
      parsedArguments = call.arguments?.trim()
        ? JSON.parse(call.arguments)
        : {};
    } catch {
      parsedArguments = undefined;
    }
    if (
      typeof parsedArguments !== 'object' ||
      parsedArguments === null ||
      Array.isArray(parsedArguments)
    ) {
      return [
        {
          type: 'error',
          message: `Provider returned malformed tool call arguments for "${name}": ${call.arguments}`,
        },
      ];
    }
    const toolCall: ToolCall = {
      id: call.call_id || randomUUID(),
      name,
      arguments: parsedArguments as Record<string, unknown>,
    };
    events.push({
      type: 'tool_call',
      toolCall,
      ...(events.length === 0 && Object.keys(roundExtras).length
        ? { messageVendorExtras: roundExtras }
        : {}),
    });
  }
  return events;
}

/**
 * Reads a `/responses` event stream into the adapter's canonical events: text deltas as they
 * arrive, `reasoning_started` once when the model starts reasoning before any text, the round's
 * tool calls once the response ends, then `done` with the token usage.
 *
 * Tool calls are emitted only on `response.completed`/`response.incomplete`, not as each one
 * streams, so a response that fails or is cut afterwards never runs a tool.
 * `response.incomplete` (output token limit, content filter) ends the turn like Chat Completions'
 * `finish_reason: 'length'`: the text already shown is kept. A stream that closes without a
 * terminal event after text was shown is reported as truncated. One that closes before any text
 * ends with `done` and no tool call, even if a call had already streamed, so the chat route's
 * no-text recovery runs instead of a tool from an unfinished response.
 */
export async function* readResponsesStream(
  body: ReadableStream<Uint8Array>,
  signal: AbortSignal,
  apiKey?: string,
): AsyncGenerator<ProviderStreamEvent> {
  const calls: OutputItem[] = [];
  const seenCallIds = new Set<string>();
  const reasoning: ReasoningItem[] = [];
  // Phase of the round's last message item (see RESPONSES_PHASE_EXTRA).
  let phase: string | undefined;
  let sawText = false;
  let reasoningSignalled = false;

  function* finish(usage: StreamUsage | undefined): Generator<StreamEvent> {
    const toolEvents = toToolCallEvents(calls, reasoning, phase);
    yield* toolEvents;
    if (toolEvents.some(event => event.type === 'error')) {
      return;
    }
    yield usage ? { type: 'done', usage } : { type: 'done' };
  }

  try {
    for await (const payload of iterateSseLines(body, signal)) {
      let event: ResponsesStreamEvent;
      try {
        event = JSON.parse(payload);
      } catch {
        // Same as Chat Completions: skip a malformed frame rather than abort the whole stream.
        continue;
      }
      switch (event.type) {
        case 'response.output_text.delta':
        case 'response.refusal.delta':
          if (event.delta) {
            sawText = true;
            yield { type: 'delta', content: event.delta };
          }
          break;
        case 'response.output_item.added':
          if (
            event.item?.type === 'reasoning' &&
            !reasoningSignalled &&
            !sawText
          ) {
            reasoningSignalled = true;
            yield { type: 'reasoning_started' };
          }
          break;
        case 'response.output_item.done': {
          const item = event.item;
          if (item?.type === 'function_call') {
            // Keyed by call id: a call is never run twice, even if an item is repeated.
            const callId = item.call_id ?? '';
            if (!callId || !seenCallIds.has(callId)) {
              seenCallIds.add(callId);
              calls.push(item);
            }
          } else if (item?.type === 'message') {
            if (typeof item.phase === 'string') {
              phase = item.phase;
            }
          } else if (
            item?.type === 'reasoning' &&
            typeof item.encrypted_content === 'string'
          ) {
            reasoning.push({
              type: 'reasoning',
              encrypted_content: item.encrypted_content,
              summary: [],
            });
          }
          break;
        }
        case 'response.completed':
        case 'response.incomplete': {
          const usage = event.response?.usage;
          yield* finish(
            usage
              ? {
                  inputTokens: usage.input_tokens,
                  outputTokens: usage.output_tokens,
                }
              : undefined,
          );
          return;
        }
        case 'response.failed':
        case 'error':
          yield {
            type: 'error',
            message: sanitizeProviderErrorBody(
              event.response?.error?.message ??
                event.message ??
                'The AI provider could not generate a response.',
              apiKey,
            ),
          };
          return;
        default:
          // Lifecycle events (created, in_progress, content_part.*, *.done) carry nothing new.
          break;
      }
    }
    if (sawText) {
      yield { type: 'error', message: PROVIDER_STREAM_TRUNCATED_MESSAGE };
      return;
    }
    // No terminal event: any call that streamed belongs to an unfinished response, so none runs.
    yield { type: 'done' };
  } catch (error) {
    if (signal.aborted) {
      return;
    }
    yield { type: 'error', message: describeConnectionError(error) };
  }
}
