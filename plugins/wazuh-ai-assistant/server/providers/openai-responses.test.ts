import { ChatMessage, ProviderConfig, ToolSpec } from '../../common/types';
import { OpenAiCompatibleAdapter } from './openai-compatible';
import { ChatStreamOptions, ProviderStreamEvent } from './types';
import { assertProviderUrlAllowed } from './url-guard';

jest.mock('./url-guard', () => ({
  ...jest.requireActual('./url-guard'),
  assertProviderUrlAllowed: jest.fn().mockResolvedValue(undefined),
}));

const config: ProviderConfig = {
  id: 'test',
  name: 'OpenAI',
  type: 'openai_compatible',
  baseUrl: 'https://api.openai.com/v1/',
  model: 'gpt-6.2-sol',
  apiKey: 'synthetic-key',
};
const tool: ToolSpec = {
  name: 'get_agents',
  description: 'List agents',
  parameters: { type: 'object', properties: { limit: { type: 'number' } } },
};
const question: ChatMessage[] = [
  { role: 'system', content: 'Use tools.' },
  { role: 'user', content: 'How many agents?' },
];
const call = {
  type: 'function_call',
  id: 'fc_1',
  call_id: 'call_1',
  name: tool.name,
  arguments: '{"limit":1}',
};
const reasoning = {
  type: 'reasoning',
  id: 'rs_1',
  summary: [],
  encrypted_content: 'opaque',
};
const complete = (output: unknown[] = []) => ({
  type: 'response.completed',
  response: { output, usage: { input_tokens: 17, output_tokens: 4 } },
});

const originalFetch = globalThis.fetch;
const mockFetch = jest.fn();
beforeEach(() => {
  mockFetch.mockReset();
  globalThis.fetch = mockFetch;
});
afterEach(() => {
  globalThis.fetch = originalFetch;
});

function respond(...frames: unknown[]) {
  const body = frames
    .map(frame => 'data: ' + JSON.stringify(frame) + '\n\n')
    .join('');
  mockFetch.mockResolvedValueOnce(new Response(body));
}

function body(index = 0) {
  return JSON.parse(mockFetch.mock.calls[index][1].body);
}

async function chat(
  options?: ChatStreamOptions,
  messages = question,
  provider = config,
  signal = new AbortController().signal,
) {
  const events: ProviderStreamEvent[] = [];
  const adapter = new OpenAiCompatibleAdapter();
  for await (const event of adapter.chatStream(
    provider,
    messages,
    signal,
    options,
  )) {
    events.push(event);
  }
  return events;
}

test('routes a forced call through Responses and returns its result by call_id', async () => {
  respond(
    {
      type: 'response.output_item.added',
      output_index: 0,
      item: { type: 'reasoning' },
    },
    { type: 'response.reasoning_text.delta', delta: 'private' },
    { type: 'response.output_item.done', output_index: 0, item: reasoning },
    {
      type: 'response.output_item.added',
      output_index: 1,
      item: { ...call, arguments: '' },
    },
    {
      type: 'response.function_call_arguments.delta',
      output_index: 1,
      delta: '{"limit":',
    },
    {
      type: 'response.function_call_arguments.delta',
      output_index: 1,
      delta: '1}',
    },
    {
      type: 'response.function_call_arguments.done',
      output_index: 1,
      arguments: call.arguments,
    },
    { type: 'response.output_item.done', output_index: 1, item: call },
    complete([reasoning, call]),
  );
  const events = await chat({
    tools: [tool],
    toolChoice: { name: tool.name },
    temperature: 0,
  });
  const endpoint = 'https://api.openai.com/v1/responses';
  expect(mockFetch.mock.calls[0][0]).toBe(endpoint);
  expect(assertProviderUrlAllowed).toHaveBeenCalledWith(endpoint);
  expect(mockFetch.mock.calls[0][1].redirect).toBe('error');
  expect(body()).toEqual({
    model: config.model,
    input: question,
    stream: true,
    store: false,
    include: ['reasoning.encrypted_content'],
    temperature: 0,
    tools: [
      {
        type: 'function',
        name: tool.name,
        description: tool.description,
        parameters: {
          type: 'object',
          properties: { limit: { type: ['number', 'string'] } },
        },
        strict: false,
      },
    ],
    tool_choice: { type: 'function', name: tool.name },
    parallel_tool_calls: false,
  });
  expect(events.map(event => event.type)).toEqual([
    'reasoning_started',
    'tool_call',
    'done',
  ]);
  const event = events[1];
  if (event.type !== 'tool_call') {
    throw new Error('Expected tool call');
  }
  expect(event.toolCall).toEqual({
    id: 'call_1',
    name: tool.name,
    arguments: { limit: 1 },
  });
  expect(JSON.stringify(events)).not.toContain('private');

  respond({ type: 'response.output_text.delta', delta: 'Three' }, complete());
  const answer = await chat(undefined, [
    ...question,
    {
      role: 'assistant',
      content: '',
      toolCalls: [event.toolCall],
      vendorExtras: event.messageVendorExtras,
    },
    { role: 'tool', toolCallId: event.toolCall.id, content: '3' },
  ]);
  expect(body(1).input).toEqual([
    ...question,
    { type: 'reasoning', encrypted_content: 'opaque', summary: [] },
    {
      type: 'function_call',
      name: tool.name,
      arguments: call.arguments,
      call_id: 'call_1',
    },
    { type: 'function_call_output', call_id: 'call_1', output: '3' },
  ]);
  expect(body(1)).not.toHaveProperty('tools');
  expect(body(1)).not.toHaveProperty('tool_choice');
  expect(answer).toEqual([
    { type: 'delta', content: 'Three' },
    { type: 'done', usage: { inputTokens: 17, outputTokens: 4 } },
  ]);
});

test('streams a connection test without tools or private reasoning', async () => {
  respond(
    { type: 'response.reasoning_summary_text.delta', delta: 'hidden' },
    { type: 'response.output_text.delta', delta: '<thi' },
    { type: 'response.output_text.delta', delta: 'nk>hidden</think>O' },
    { type: 'response.output_text.delta', delta: 'K' },
    complete(),
  );
  const events = await chat(undefined, question, {
    ...config,
    model: 'gpt-6.1-terra',
  });
  expect(body()).not.toHaveProperty('tools');
  expect(body()).not.toHaveProperty('temperature');
  expect(events).toEqual([
    { type: 'delta', content: 'O' },
    { type: 'delta', content: 'K' },
    { type: 'done', usage: { inputTokens: 17, outputTokens: 4 } },
  ]);
});

test.each([
  ['https://api.openai.com/v1', 'gpt-4o'],
  ['https://api.openai.com.example/v1', 'gpt-6.2-sol'],
  ['https://example.test/api.openai.com/v1', 'gpt-6.1-terra'],
  ['http://127.0.0.1:8080/v1', 'gpt-6.2-sol'],
])('preserves Chat Completions for %s and %s', async (baseUrl, model) => {
  respond({ choices: [{ delta: { content: 'ok' }, finish_reason: 'stop' }] });
  const events = await chat({ tools: [tool] }, question, {
    ...config,
    baseUrl,
    model,
  });
  expect(mockFetch.mock.calls[0][0]).toBe(baseUrl + '/chat/completions');
  expect(body().messages).toEqual(question);
  expect(body().tools[0].function.name).toBe(tool.name);
  expect(events).toEqual([{ type: 'delta', content: 'ok' }, { type: 'done' }]);
});

test('accepts arguments split across deltas when the terminal frame omits output', async () => {
  respond(
    {
      type: 'response.output_item.added',
      output_index: 0,
      item: { ...call, arguments: '' },
    },
    {
      type: 'response.function_call_arguments.delta',
      output_index: 0,
      delta: '{"lim',
    },
    {
      type: 'response.function_call_arguments.delta',
      output_index: 0,
      delta: 'it":1}',
    },
    { type: 'response.completed', response: {} },
  );
  expect(await chat({ tools: [tool] })).toEqual([
    {
      type: 'tool_call',
      toolCall: { id: call.call_id, name: tool.name, arguments: { limit: 1 } },
    },
    { type: 'done' },
  ]);
  expect(body().tool_choice).toBe('auto');
});

test('deduplicates call IDs and replays only the scrubbed assistant text and arguments', async () => {
  respond(
    complete([reasoning, { type: 'message', phase: 'commentary' }, call, call]),
  );
  const events = await chat({ tools: [tool] });
  expect(events.map(event => event.type)).toEqual(['tool_call', 'done']);
  const event = events[0];
  if (event.type !== 'tool_call') {
    throw new Error('Expected tool call');
  }
  respond(complete());
  await chat(undefined, [
    ...question,
    {
      role: 'assistant',
      content: 'Checking HOST_1',
      vendorExtras: event.messageVendorExtras,
      toolCalls: [{ ...event.toolCall, arguments: { host: 'HOST_1' } }],
    },
    { role: 'tool', toolCallId: call.call_id, content: 'result' },
  ]);
  expect(body(1).input.slice(-3)).toEqual([
    { role: 'assistant', content: 'Checking HOST_1', phase: 'commentary' },
    {
      type: 'function_call',
      name: call.name,
      call_id: call.call_id,
      arguments: '{"host":"HOST_1"}',
    },
    { type: 'function_call_output', call_id: call.call_id, output: 'result' },
  ]);
});

test.each([
  { type: 'error', message: 'bad synthetic-key' },
  {
    type: 'response.failed',
    response: { error: { message: 'bad synthetic-key' } },
  },
  { type: 'response.incomplete', response: { output: [call] } },
  {
    type: 'response.completed',
    response: { status: 'incomplete', output: [call] },
  },
  complete([{ ...call, arguments: 'synthetic-key' }]),
  complete([{ ...call, arguments: '[]' }]),
  complete([{ ...call, call_id: undefined }]),
])('never runs a tool or leaks arguments on an error (%j)', async terminal => {
  respond(
    { type: 'response.output_item.done', output_index: 0, item: call },
    terminal,
  );
  const events = await chat({ tools: [tool] });
  expect(events.map(event => event.type)).toEqual(['error']);
  expect(JSON.stringify(events)).not.toContain('synthetic-key');
});

test('a stream cut after output_item.done cannot dispatch a partial round', async () => {
  respond({ type: 'response.output_item.done', output_index: 0, item: call });
  const events = await chat({ tools: [tool] });
  expect(events.map(event => event.type)).toEqual(['error']);
});

test('stops without dispatching tools or reporting truncation on cancellation', async () => {
  const controller = new AbortController();
  respond(
    { type: 'response.output_text.delta', delta: 'Start' },
    complete([call]),
  );
  const stream = new OpenAiCompatibleAdapter()
    .chatStream(config, question, controller.signal, { tools: [tool] })
    [Symbol.asyncIterator]();
  expect((await stream.next()).value).toEqual({
    type: 'delta',
    content: 'Start',
  });
  controller.abort();
  expect((await stream.next()).done).toBe(true);
});

test('retries a temperature rejection without changing endpoints', async () => {
  mockFetch.mockResolvedValueOnce(
    new Response('Unsupported parameter: temperature', { status: 400 }),
  );
  respond(complete());
  await chat({ temperature: 0.2, tools: [tool] }, question, {
    ...config,
    model: 'gpt-6.2-sol-2026-01-01',
  });
  expect(body().temperature).toBe(0.2);
  expect(body(1)).not.toHaveProperty('temperature');
  expect(mockFetch.mock.calls.map(([url]) => url)).toEqual([
    'https://api.openai.com/v1/responses',
    'https://api.openai.com/v1/responses',
  ]);
});

test('stops at a malformed event without echoing the payload', async () => {
  mockFetch.mockResolvedValueOnce(new Response('data: {synthetic-key\n\n'));
  const events = await chat();
  expect(events.map(event => event.type)).toEqual(['error']);
  expect(JSON.stringify(events)).not.toContain('synthetic-key');
});

test('honors a URL guard rejection before fetching', async () => {
  (assertProviderUrlAllowed as jest.Mock).mockRejectedValueOnce(
    new Error('blocked'),
  );
  expect(await chat()).toEqual([{ type: 'error', message: 'blocked' }]);
  expect(mockFetch).not.toHaveBeenCalled();
});
