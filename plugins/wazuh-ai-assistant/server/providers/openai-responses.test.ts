import assert from 'node:assert/strict';
import {
  ChatMessage,
  ProviderConfig,
  StreamEvent,
  ToolSpec,
} from '../../common/types';
import { OpenAiCompatibleAdapter } from './openai-compatible';
import {
  buildResponsesBody,
  readResponsesStream,
  RESPONSES_PHASE_EXTRA,
  RESPONSES_REASONING_EXTRA,
  usesOpenAiResponses,
} from './openai-responses';
import { PROVIDER_STREAM_TRUNCATED_MESSAGE } from './sse-utils';
import { ProviderStreamEvent } from './types';

// The URL guard resolves real hostnames through DNS. These tests point the adapter at
// api.openai.com to select the Responses path, so the guard is stubbed: they must not need network
// access. The guard itself is covered by url-guard.test.ts.
jest.mock('./url-guard', () => ({
  ...jest.requireActual('./url-guard'),
  assertProviderUrlAllowed: jest.fn(() => Promise.resolve()),
}));

const OPENAI_CONFIG: ProviderConfig = {
  id: 'openai-1',
  name: 'OpenAI',
  type: 'openai_compatible',
  baseUrl: 'https://api.openai.com/v1',
  model: 'gpt-6.1-terra',
  apiKey: 'sk-test-secret-key',
};

const GET_AGENTS_TOOL: ToolSpec = {
  name: 'get_agents',
  description: 'List agents filtered by status',
  parameters: {
    type: 'object',
    properties: {
      status: { type: 'string', enum: ['active', 'disconnected'] },
      limit: { type: 'number' },
    },
  },
};

/** An SSE body in the format `/responses` streams: an `event:` line, then the `data:` line. */
function responsesSse(events: Array<Record<string, unknown>>): string {
  return events
    .map(event => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`)
    .join('');
}

function bodyStream(text: string): ReadableStream<Uint8Array> {
  return new Response(text).body as ReadableStream<Uint8Array>;
}

async function readAll(
  sse: string,
  apiKey?: string,
): Promise<ProviderStreamEvent[]> {
  const events: ProviderStreamEvent[] = [];
  for await (const event of readResponsesStream(
    bodyStream(sse),
    new AbortController().signal,
    apiKey,
  )) {
    events.push(event);
  }
  return events;
}

const COMPLETED = (usage = { input_tokens: 152, output_tokens: 19 }) => ({
  type: 'response.completed',
  response: { status: 'completed', usage },
});

// Recorded from gpt-6.1-terra on 2026-12-21 (ids shortened): a reasoning item, then the call.
const TOOL_ROUND = [
  { type: 'response.created', response: { status: 'in_progress' } },
  {
    type: 'response.output_item.added',
    output_index: 0,
    item: {
      type: 'reasoning',
      encrypted_content: 'gAAAA-partial',
      summary: [],
    },
  },
  {
    type: 'response.output_item.done',
    output_index: 0,
    item: { type: 'reasoning', encrypted_content: 'gAAAA-final', summary: [] },
  },
  {
    type: 'response.output_item.added',
    output_index: 1,
    item: {
      type: 'function_call',
      call_id: 'call_1',
      name: 'get_agents',
      arguments: '',
    },
  },
  {
    type: 'response.function_call_arguments.delta',
    output_index: 1,
    delta: '{"status":"dis',
  },
  {
    type: 'response.function_call_arguments.delta',
    output_index: 1,
    delta: 'connected"}',
  },
  {
    type: 'response.function_call_arguments.done',
    output_index: 1,
    arguments: '{"status":"disconnected"}',
  },
  {
    type: 'response.output_item.done',
    output_index: 1,
    item: {
      type: 'function_call',
      call_id: 'call_1',
      name: 'get_agents',
      arguments: '{"status":"disconnected"}',
      status: 'completed',
    },
  },
  COMPLETED(),
];

// --- endpoint selection ---------------------------------------------------------------------------

test("usesOpenAiResponses: only OpenAI's own API host selects /responses", () => {
  assert.equal(usesOpenAiResponses('https://api.openai.com/v1'), true);
  assert.equal(usesOpenAiResponses('https://api.openai.com/v1/'), true);
  assert.equal(usesOpenAiResponses('https://API.OpenAI.com/v1'), true);
  assert.equal(
    usesOpenAiResponses(
      'https://generativelanguage.googleapis.com/v1beta/openai',
    ),
    false,
  );
  assert.equal(usesOpenAiResponses('http://localhost:11434/v1'), false);
  assert.equal(
    usesOpenAiResponses('https://api.openai.com.example.net/v1'),
    false,
  );
  assert.equal(usesOpenAiResponses('not a url'), false);
});

// --- request body ---------------------------------------------------------------------------------

test('buildResponsesBody: maps history, tool calls, tool results and reasoning to input items', () => {
  const messages: ChatMessage[] = [
    { role: 'system', content: 'You answer questions about agents.' },
    { role: 'user', content: 'How many disconnected agents are there?' },
    {
      role: 'assistant',
      content: 'Let me check.',
      toolCalls: [
        {
          id: 'call_1',
          name: 'get_agents',
          arguments: { status: 'disconnected' },
        },
      ],
      vendorExtras: {
        [RESPONSES_REASONING_EXTRA]: [
          { type: 'reasoning', encrypted_content: 'gAAAA-final', summary: [] },
          { type: 'not-reasoning' },
        ],
      },
    },
    { role: 'tool', toolCallId: 'call_1', content: '{"total":7}' },
    { role: 'assistant', content: '' },
  ];

  const body = buildResponsesBody('gpt-6.1-terra', messages, undefined, true);

  assert.equal(body.model, 'gpt-6.1-terra');
  assert.equal(body.stream, true);
  assert.equal(body.store, false);
  assert.deepEqual(body.include, ['reasoning.encrypted_content']);
  assert.deepEqual(body.input, [
    { role: 'system', content: 'You answer questions about agents.' },
    { role: 'user', content: 'How many disconnected agents are there?' },
    { type: 'reasoning', encrypted_content: 'gAAAA-final', summary: [] },
    { role: 'assistant', content: 'Let me check.' },
    {
      type: 'function_call',
      call_id: 'call_1',
      name: 'get_agents',
      arguments: '{"status":"disconnected"}',
    },
    { type: 'function_call_output', call_id: 'call_1', output: '{"total":7}' },
  ]);
  assert.equal('tools' in body, false);
  assert.equal('tool_choice' in body, false);
  assert.equal('temperature' in body, false);
});

test('buildResponsesBody: sends non-strict flat function tools and one call at a time', () => {
  const body = buildResponsesBody(
    'gpt-6.1-terra',
    [{ role: 'user', content: 'hi' }],
    { tools: [GET_AGENTS_TOOL] },
    true,
  );
  assert.deepEqual(body.tools, [
    {
      type: 'function',
      name: 'get_agents',
      description: 'List agents filtered by status',
      parameters: {
        type: 'object',
        properties: {
          status: { type: 'string', enum: ['active', 'disconnected'] },
          // widenNumericTypes, as on Chat Completions.
          limit: { type: ['number', 'string'] },
        },
      },
      strict: false,
    },
  ]);
  assert.equal(body.tool_choice, 'auto');
  assert.equal(body.parallel_tool_calls, false);
});

test('buildResponsesBody: maps every tool choice', () => {
  const choice = (toolChoice: Parameters<typeof buildResponsesBody>[2]) =>
    buildResponsesBody(
      'm',
      [],
      { tools: [GET_AGENTS_TOOL], ...toolChoice },
      true,
    ).tool_choice;
  assert.equal(choice({ toolChoice: 'none' }), 'none');
  assert.equal(choice({ toolChoice: 'required' }), 'required');
  assert.deepEqual(choice({ toolChoice: { name: 'get_agents' } }), {
    type: 'function',
    name: 'get_agents',
  });
});

test('buildResponsesBody: sends temperature 0, and omits it once the model rejected it', () => {
  assert.equal(
    buildResponsesBody('m', [], { temperature: 0 }, true).temperature,
    0,
  );
  assert.equal(
    'temperature' in buildResponsesBody('m', [], { temperature: 0.2 }, false),
    false,
  );
});

// --- stream reading -------------------------------------------------------------------------------

test('readResponsesStream: streams the answer text and reports usage', async () => {
  const events = await readAll(
    responsesSse([
      { type: 'response.created', response: { status: 'in_progress' } },
      {
        type: 'response.output_item.added',
        output_index: 0,
        item: { type: 'message', role: 'assistant', phase: 'final_answer' },
      },
      {
        type: 'response.output_text.delta',
        output_index: 0,
        delta: 'There are ',
      },
      {
        type: 'response.output_text.delta',
        output_index: 0,
        delta: '**7 disconnected agents**.',
      },
      { type: 'response.output_text.done', output_index: 0, text: 'ignored' },
      COMPLETED({ input_tokens: 200, output_tokens: 12 }),
    ]),
  );
  assert.deepEqual(events, [
    { type: 'delta', content: 'There are ' },
    { type: 'delta', content: '**7 disconnected agents**.' },
    { type: 'done', usage: { inputTokens: 200, outputTokens: 12 } },
  ]);
});

test("readResponsesStream: emits the tool call on completion, with the round's reasoning", async () => {
  const events = await readAll(responsesSse(TOOL_ROUND));
  assert.deepEqual(events, [
    { type: 'reasoning_started' },
    {
      type: 'tool_call',
      toolCall: {
        id: 'call_1',
        name: 'get_agents',
        arguments: { status: 'disconnected' },
      },
      messageVendorExtras: {
        [RESPONSES_REASONING_EXTRA]: [
          { type: 'reasoning', encrypted_content: 'gAAAA-final', summary: [] },
        ],
      },
    },
    { type: 'done', usage: { inputTokens: 152, outputTokens: 19 } },
  ]);
});

test('readResponsesStream: runs a repeated call id once', async () => {
  const callDone = TOOL_ROUND[7];
  const events = await readAll(responsesSse([callDone, callDone, COMPLETED()]));
  assert.equal(events.filter(event => event.type === 'tool_call').length, 1);
});

test('readResponsesStream: does not run a tool from a response that fails', async () => {
  const events = await readAll(
    responsesSse([
      TOOL_ROUND[7],
      {
        type: 'response.failed',
        response: {
          status: 'failed',
          error: { message: 'Bad key sk-test-secret-key' },
        },
      },
    ]),
    'sk-test-secret-key',
  );
  assert.equal(events.length, 1);
  const [error] = events as StreamEvent[];
  assert.equal(error.type, 'error');
  assert.ok(
    error.type === 'error' && !error.message.includes('sk-test-secret-key'),
  );
});

test('readResponsesStream: reports an in-stream error event', async () => {
  const events = await readAll(
    responsesSse([
      {
        type: 'error',
        code: 'server_error',
        message: 'The server had an error.',
      },
    ]),
  );
  assert.deepEqual(events, [
    { type: 'error', message: 'The server had an error.' },
  ]);
});

test('readResponsesStream: malformed tool arguments end the round with an error', async () => {
  const events = await readAll(
    responsesSse([
      {
        type: 'response.output_item.done',
        item: {
          type: 'function_call',
          call_id: 'call_2',
          name: 'get_agents',
          arguments: '{"st',
        },
      },
      COMPLETED(),
    ]),
  );
  assert.equal(events.length, 1);
  assert.equal(events[0].type, 'error');
  assert.match(
    (events[0] as { message: string }).message,
    /malformed tool call arguments/,
  );
});

test('readResponsesStream: an incomplete response keeps the text already shown', async () => {
  const events = await readAll(
    responsesSse([
      { type: 'response.output_text.delta', delta: 'Partial answer' },
      {
        type: 'response.incomplete',
        response: {
          status: 'incomplete',
          incomplete_details: { reason: 'max_output_tokens' },
          usage: { input_tokens: 10, output_tokens: 5 },
        },
      },
    ]),
  );
  assert.deepEqual(events, [
    { type: 'delta', content: 'Partial answer' },
    { type: 'done', usage: { inputTokens: 10, outputTokens: 5 } },
  ]);
});

test('readResponsesStream: a stream cut after text is reported as truncated', async () => {
  const events = await readAll(
    responsesSse([{ type: 'response.output_text.delta', delta: 'There are' }]),
  );
  assert.deepEqual(events, [
    { type: 'delta', content: 'There are' },
    { type: 'error', message: PROVIDER_STREAM_TRUNCATED_MESSAGE },
  ]);
});

test('readResponsesStream: a stream cut after a function call runs no tool', async () => {
  // Everything up to the call's `output_item.done`, then the connection closes.
  const events = await readAll(responsesSse(TOOL_ROUND.slice(0, 8)));
  assert.deepEqual(events, [{ type: 'reasoning_started' }, { type: 'done' }]);
});

test("readResponsesStream: keeps the phase of the round's preamble with the tool call", async () => {
  const events = await readAll(
    responsesSse([
      {
        type: 'response.output_item.done',
        item: {
          type: 'message',
          role: 'assistant',
          phase: 'commentary',
          content: [],
        },
      },
      TOOL_ROUND[7],
      COMPLETED(),
    ]),
  );
  const call = events.find(event => event.type === 'tool_call');
  assert.deepEqual(
    call && call.type === 'tool_call' && call.messageVendorExtras,
    {
      [RESPONSES_PHASE_EXTRA]: 'commentary',
    },
  );
});

test('buildResponsesBody: replays the phase the model gave, and none when it gave none', () => {
  const toolRound = (vendorExtras?: Record<string, unknown>): ChatMessage => ({
    role: 'assistant',
    content: 'Let me check.',
    toolCalls: [{ id: 'call_1', name: 'get_agents', arguments: {} }],
    ...(vendorExtras ? { vendorExtras } : {}),
  });
  const preamble = (message: ChatMessage) =>
    (buildResponsesBody('m', [message], undefined, true).input as unknown[])[0];
  assert.deepEqual(
    preamble(toolRound({ [RESPONSES_PHASE_EXTRA]: 'commentary' })),
    {
      role: 'assistant',
      phase: 'commentary',
      content: 'Let me check.',
    },
  );
  assert.deepEqual(preamble(toolRound()), {
    role: 'assistant',
    content: 'Let me check.',
  });
});

test('readResponsesStream: a stream cut before any text ends with done', async () => {
  const events = await readAll(
    responsesSse([
      { type: 'response.created', response: { status: 'in_progress' } },
    ]) + 'data: {not json\n\n',
  );
  assert.deepEqual(events, [{ type: 'done' }]);
});

// --- adapter wiring -------------------------------------------------------------------------------

/** Replaces fetch with one that answers each request from `responses`, in order, recording the
 * URL and parsed body of every request. */
async function withFetch(
  responses: Response[],
  run: () => Promise<void>,
): Promise<Array<{ url: string; body: Record<string, unknown> }>> {
  const original = globalThis.fetch;
  const requests: Array<{ url: string; body: Record<string, unknown> }> = [];
  globalThis.fetch = ((url: string, init?: RequestInit) => {
    requests.push({ url, body: JSON.parse(String(init?.body)) });
    return Promise.resolve(responses.shift() as Response);
  }) as unknown as typeof fetch;
  try {
    await run();
  } finally {
    globalThis.fetch = original;
  }
  return requests;
}

const sseResponse = (events: Array<Record<string, unknown>>) =>
  new Response(responsesSse(events), {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream' },
  });

async function drainAdapter(
  config: ProviderConfig,
  options?: Parameters<OpenAiCompatibleAdapter['chatStream']>[3],
): Promise<ProviderStreamEvent[]> {
  const events: ProviderStreamEvent[] = [];
  for await (const event of new OpenAiCompatibleAdapter().chatStream(
    config,
    [{ role: 'user', content: 'How many disconnected agents are there?' }],
    new AbortController().signal,
    options,
  )) {
    events.push(event);
  }
  return events;
}

test('adapter: an OpenAI API provider calls /responses and yields the tool call', async () => {
  let events: ProviderStreamEvent[] = [];
  const requests = await withFetch([sseResponse(TOOL_ROUND)], async () => {
    events = await drainAdapter(OPENAI_CONFIG, { tools: [GET_AGENTS_TOOL] });
  });
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, 'https://api.openai.com/v1/responses');
  assert.equal(requests[0].body.store, false);
  assert.deepEqual(requests[0].body.input, [
    { role: 'user', content: 'How many disconnected agents are there?' },
  ]);
  assert.equal((requests[0].body.tools as unknown[]).length, 1);
  assert.ok(events.some(event => event.type === 'tool_call'));
});

test('adapter: another OpenAI-compatible endpoint keeps /chat/completions', async () => {
  const requests = await withFetch(
    [new Response('data: [DONE]\n\n', { status: 200 })],
    async () => {
      await drainAdapter({
        ...OPENAI_CONFIG,
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai/',
      });
    },
  );
  assert.equal(
    requests[0].url,
    'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
  );
  assert.ok(Array.isArray(requests[0].body.messages));
  assert.equal('input' in requests[0].body, false);
});

test('adapter: retries a /responses request without the temperature the model rejects', async () => {
  const rejection = new Response(
    JSON.stringify({
      error: {
        code: 'unsupported_parameter',
        message:
          "Unsupported parameter: 'temperature' is not supported with this model.",
        param: 'temperature',
        type: 'invalid_request_error',
      },
    }),
    { status: 400, headers: { 'Content-Type': 'application/json' } },
  );
  let events: ProviderStreamEvent[] = [];
  const requests = await withFetch(
    [
      rejection,
      sseResponse([
        { type: 'response.output_text.delta', delta: 'Hi' },
        COMPLETED(),
      ]),
    ],
    async () => {
      events = await drainAdapter(
        // Its own model id: the rejection is cached per base URL and model for the process.
        { ...OPENAI_CONFIG, model: 'gpt-6-temperature-test' },
        { temperature: 0.2 },
      );
    },
  );
  assert.equal(requests.length, 2);
  assert.equal(requests[0].body.temperature, 0.2);
  assert.equal('temperature' in requests[1].body, false);
  assert.deepEqual(events, [
    { type: 'delta', content: 'Hi' },
    { type: 'done', usage: { inputTokens: 152, outputTokens: 19 } },
  ]);
});
