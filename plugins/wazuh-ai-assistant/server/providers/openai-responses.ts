import { ChatMessage, StreamEvent } from '../../common/types';
import { InlineReasoningMarkupFilter } from './inline-reasoning-markup-filter';
import { sanitizeProviderErrorBody } from './retry';
import {
  iterateSseLines,
  PROVIDER_STREAM_TRUNCATED_MESSAGE,
} from './sse-utils';
import {
  ChatStreamOptions,
  describeConnectionError,
  ProviderStreamEvent,
} from './types';
import { widenNumericTypes } from './wire-schema';

const OPENAI_API_ROOT = /^https:\/\/api\.openai\.com(?::443)?\/v1$/i;
const GPT_6_MODEL = /^gpt-6(?:[.-]|$)/;

// Use the same protocol for the connectivity test, router, tool rounds and final answer.
// A compatible endpoint may only support Chat Completions, even with the same model name.
export function usesResponses(baseUrl: string, model: string): boolean {
  return OPENAI_API_ROOT.test(baseUrl) && GPT_6_MODEL.test(model);
}

function inputItems(message: ChatMessage): Record<string, unknown>[] {
  const { role, content, toolCalls, vendorExtras } = message;
  if (role === 'tool') {
    return [
      {
        type: 'function_call_output',
        call_id: message.toolCallId,
        output: content,
      },
    ];
  }
  if (role !== 'assistant' || !toolCalls?.length) {
    return [{ role, content }];
  }

  // Rebuild text and arguments from the scrubbed messages, never from raw provider output.
  const items: Record<string, unknown>[] = [];
  const encrypted = vendorExtras?.encryptedReasoning;
  if (Array.isArray(encrypted)) {
    for (const value of encrypted) {
      items.push({ type: 'reasoning', encrypted_content: value, summary: [] });
    }
  }
  if (content) {
    items.push({ role, content, phase: vendorExtras?.phase });
  }
  for (const call of toolCalls) {
    items.push({
      type: 'function_call',
      call_id: call.id,
      name: call.name,
      arguments: JSON.stringify(call.arguments),
    });
  }
  return items;
}

export function buildResponsesBody(
  model: string,
  messages: ChatMessage[],
  options: ChatStreamOptions | undefined,
  includeTemperature: boolean,
): Record<string, unknown> {
  const body: Record<string, unknown> = {
    model,
    stream: true,
    store: false,
    include: ['reasoning.encrypted_content'],
    input: messages.flatMap(inputItems),
  };
  if (includeTemperature && options?.temperature !== undefined) {
    body.temperature = options.temperature;
  }
  if (options?.tools?.length) {
    body.tools = options.tools.map(tool => ({
      type: 'function',
      name: tool.name,
      description: tool.description,
      parameters: widenNumericTypes(tool.parameters),
      // Wazuh tools have optional parameters. Do not normalize these to required.
      strict: false,
    }));
    const choice = options.toolChoice ?? 'auto';
    body.tool_choice =
      typeof choice === 'string'
        ? choice
        : { type: 'function', name: choice.name };
    body.parallel_tool_calls = false;
  }
  return body;
}

interface OutputItem {
  type: string;
  call_id?: string;
  name?: string;
  arguments?: string;
  encrypted_content?: string;
  phase?: string;
}

interface ResponseFrame {
  type: string;
  output_index: number;
  item?: OutputItem;
  delta?: string;
  arguments?: string;
  message?: string;
  response?: {
    status?: string;
    output?: OutputItem[];
    error?: { message?: string };
    usage?: { input_tokens: number; output_tokens: number };
  };
}

function toolEvents(items: OutputItem[]): StreamEvent[] {
  const events: StreamEvent[] = [];
  const seen = new Set<string>();
  let encryptedReasoning: string[] = [];
  let phase: string | undefined;
  for (const item of items) {
    if (item.type === 'reasoning' && item.encrypted_content) {
      encryptedReasoning.push(item.encrypted_content);
    }
    if (item.type === 'message') {
      phase = item.phase;
    }
    if (item.type !== 'function_call') {
      continue;
    }
    const { call_id: id, name } = item;
    if (id && seen.has(id)) {
      continue;
    }
    let args;
    try {
      args = JSON.parse(item.arguments ?? '');
    } catch {
      args = null;
    }
    if (
      typeof id !== 'string' ||
      !id ||
      typeof name !== 'string' ||
      !name ||
      !args ||
      typeof args !== 'object' ||
      Array.isArray(args)
    ) {
      return [
        {
          type: 'error',
          message: 'The provider returned an invalid function call.',
        },
      ];
    }
    seen.add(id);
    // Message extras stay inside the current server turn. ToolCall itself goes to the browser.
    events.push({
      type: 'tool_call',
      toolCall: { id, name, arguments: args },
      ...(encryptedReasoning.length || phase
        ? { messageVendorExtras: { encryptedReasoning, phase } }
        : {}),
    });
    encryptedReasoning = [];
    phase = undefined;
  }
  return events;
}

/** Stream text immediately. Commit calls only on successful completion, once per call_id. */
export async function* readResponsesStream(
  body: ReadableStream<Uint8Array>,
  signal: AbortSignal,
  secret?: string,
): AsyncGenerator<ProviderStreamEvent> {
  const items = new Map<number, OutputItem>();
  const filter = new InlineReasoningMarkupFilter();
  let thinking = false;
  try {
    for await (const payload of iterateSseLines(body, signal)) {
      if (signal.aborted) {
        return;
      }
      let frame: ResponseFrame;
      try {
        frame = JSON.parse(payload);
      } catch {
        yield {
          type: 'error',
          message: 'Invalid event in the provider stream.',
        };
        return;
      }
      const { type, output_index: index, item, response } = frame;
      switch (type) {
        case 'response.output_text.delta':
        case 'response.refusal.delta': {
          const content = filter.push(frame.delta ?? '');
          if (content) {
            yield { type: 'delta', content };
          }
          break;
        }
        case 'response.output_item.added':
        case 'response.output_item.done':
          if (item) {
            items.set(index, item);
            if (item.type === 'reasoning' && !thinking) {
              thinking = true;
              yield { type: 'reasoning_started' };
            }
          }
          break;
        case 'response.function_call_arguments.delta':
        case 'response.function_call_arguments.done': {
          const call = items.get(index);
          if (call?.type === 'function_call') {
            call.arguments =
              frame.arguments ?? (call.arguments ?? '') + (frame.delta ?? '');
          }
          break;
        }
        case 'error':
        case 'response.failed':
          yield {
            type: 'error',
            message: sanitizeProviderErrorBody(
              response?.error?.message ??
                frame.message ??
                'The provider failed to generate a response.',
              secret,
            ),
          };
          return;
        case 'response.incomplete':
          yield {
            type: 'error',
            message: 'The provider returned an incomplete response. Try again.',
          };
          return;
        case 'response.completed': {
          if (
            !response ||
            (response.status && response.status !== 'completed')
          ) {
            yield { type: 'error', message: PROVIDER_STREAM_TRUNCATED_MESSAGE };
            return;
          }
          const trailing = filter.flush();
          if (trailing) {
            yield { type: 'delta', content: trailing };
          }
          // The terminal snapshot repeats the streamed items and includes encrypted reasoning.
          const output = response.output ?? [...items.values()];
          for (const event of toolEvents(output)) {
            if (signal.aborted) {
              return;
            }
            yield event;
            if (event.type === 'error') {
              return;
            }
          }
          const usage = response.usage;
          yield usage
            ? {
                type: 'done',
                usage: {
                  inputTokens: usage.input_tokens,
                  outputTokens: usage.output_tokens,
                },
              }
            : { type: 'done' };
          return;
        }
        default:
          // Ignore lifecycle events and reasoning content.
          break;
      }
    }
    if (!signal.aborted) {
      yield { type: 'error', message: PROVIDER_STREAM_TRUNCATED_MESSAGE };
    }
  } catch (error) {
    if (!signal.aborted) {
      yield {
        type: 'error',
        message: sanitizeProviderErrorBody(
          describeConnectionError(error),
          secret,
        ),
      };
    }
  }
}
