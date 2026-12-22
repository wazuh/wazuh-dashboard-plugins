import assert from 'node:assert/strict';
import { ProviderConfig, ToolSpec } from '../../common/types';
import { OpenAiCompatibleAdapter } from './openai-compatible';
import {
  initialWireFormat,
  isChatOnlyModelRejection,
  isResponsesRequiredRejection,
} from './openai-wire-format';
import { ProviderStreamEvent } from './types';

// The OpenAI API tests use api.openai.com, which the URL guard would resolve through DNS. The guard
// itself is covered by url-guard.test.ts.
jest.mock('./url-guard', () => ({
  ...jest.requireActual('./url-guard'),
  assertProviderUrlAllowed: jest.fn(() => Promise.resolve()),
}));

// A gateway in front of OpenAI's reasoning models (LiteLLM, Azure OpenAI...). A literal loopback IP
// keeps the URL guard off the network. Each test uses its own model id: the learned format is
// cached per base URL and model for the whole process.
const GATEWAY: ProviderConfig = {
  id: 'gateway-1',
  name: 'Gateway',
  type: 'openai_compatible',
  baseUrl: 'http://127.0.0.1:19999/v1',
  model: 'unset',
  apiKey: 'sk-gateway-key',
};

const GET_AGENTS_TOOL: ToolSpec = {
  name: 'get_agents',
  description: 'List agents filtered by status',
  parameters: {
    type: 'object',
    properties: {
      status: { type: 'string', enum: ['active', 'disconnected'] },
    },
  },
};

// Recorded from the OpenAI API on 2026-12-21.
const OPENAI_REJECTION = {
  error: {
    message:
      'Function tools with reasoning_effort are not supported for gpt-6.1-terra in ' +
      "/v1/chat/completions. To use function tools, use /v1/responses or set reasoning_effort to 'none'.",
    type: 'invalid_request_error',
    param: 'reasoning_effort',
    code: null,
  },
};
const OPENAI_REJECTION_OTHER_WORDING =
  "On this model, function tools conflict with the default 'reasoning_effort' in Chat " +
  "Completions. To disable reasoning in Chat, set 'reasoning_effort' to 'none'. For reasoning " +
  'across tool turns, check whether /v1/responses supports your model and settings.';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const sse = (text: string) =>
  new Response(text, {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream' },
  });

const RESPONSES_TOOL_CALL = sse(
  [
    {
      type: 'response.output_item.done',
      item: {
        type: 'function_call',
        call_id: 'call_1',
        name: 'get_agents',
        arguments: '{"status":"disconnected"}',
      },
    },
    {
      type: 'response.completed',
      response: { usage: { input_tokens: 9, output_tokens: 3 } },
    },
  ]
    .map(event => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`)
    .join(''),
);

const CHAT_TOOL_CALL = () =>
  sse(
    [
      {
        choices: [
          {
            delta: {
              tool_calls: [
                {
                  index: 0,
                  id: 'call_2',
                  function: {
                    name: 'get_agents',
                    arguments: '{"status":"active"}',
                  },
                },
              ],
            },
            finish_reason: 'tool_calls',
          },
        ],
      },
    ]
      .map(chunk => `data: ${JSON.stringify(chunk)}\n\n`)
      .join('') + 'data: [DONE]\n\n',
  );

interface SentRequest {
  path: string;
  body: Record<string, unknown>;
}

/** Answers each request from `responses`, in order, and records its path and body. */
async function withGateway(
  responses: Response[],
  run: () => Promise<void>,
): Promise<SentRequest[]> {
  const original = globalThis.fetch;
  const sent: SentRequest[] = [];
  globalThis.fetch = ((url: string, init?: RequestInit) => {
    sent.push({
      path: new URL(url).pathname,
      body: JSON.parse(String(init?.body)),
    });
    const next = responses.shift();
    return Promise.resolve(
      next ?? json(500, { error: { message: 'unexpected request' } }),
    );
  }) as unknown as typeof fetch;
  try {
    await run();
  } finally {
    globalThis.fetch = original;
  }
  return sent;
}

async function ask(config: ProviderConfig): Promise<ProviderStreamEvent[]> {
  const events: ProviderStreamEvent[] = [];
  for await (const event of new OpenAiCompatibleAdapter().chatStream(
    config,
    [{ role: 'user', content: 'How many disconnected agents are there?' }],
    new AbortController().signal,
    { tools: [GET_AGENTS_TOOL] },
  )) {
    events.push(event);
  }
  return events;
}

const toolCallIds = (events: ProviderStreamEvent[]) =>
  events.flatMap(event =>
    event.type === 'tool_call' ? [event.toolCall.id] : [],
  );

// --- rejection detection --------------------------------------------------------------------------

test('isResponsesRequiredRejection: matches both OpenAI wordings and a wrapped gateway error', () => {
  assert.equal(
    isResponsesRequiredRejection(400, JSON.stringify(OPENAI_REJECTION)),
    true,
  );
  assert.equal(
    isResponsesRequiredRejection(400, OPENAI_REJECTION_OTHER_WORDING),
    true,
  );
  assert.equal(
    isResponsesRequiredRejection(
      400,
      JSON.stringify({
        error: {
          message: `litellm.BadRequestError: OpenAIException - ${OPENAI_REJECTION.error.message}`,
          code: '400',
        },
      }),
    ),
    true,
  );
});

test('isResponsesRequiredRejection: ignores other errors', () => {
  assert.equal(
    isResponsesRequiredRejection(500, JSON.stringify(OPENAI_REJECTION)),
    false,
  );
  assert.equal(
    isResponsesRequiredRejection(
      400,
      '{"error":{"message":"Invalid schema for function"}}',
    ),
    false,
  );
  assert.equal(
    isResponsesRequiredRejection(
      400,
      '{"error":{"message":"Unknown reasoning_effort value"}}',
    ),
    false,
  );
});

test('initialWireFormat: OpenAI starts on /responses, any other endpoint on /chat/completions', () => {
  assert.equal(
    initialWireFormat({ ...GATEWAY, baseUrl: 'https://api.openai.com/v1' }),
    'responses',
  );
  assert.equal(initialWireFormat({ ...GATEWAY, model: 'never-used' }), 'chat');
});

// --- adapter fallback -----------------------------------------------------------------------------

test('gateway: a rejected tool request moves to /responses, and later requests start there', async () => {
  const config = { ...GATEWAY, model: 'gpt-6-moves-to-responses' };
  let events: ProviderStreamEvent[] = [];
  const sent = await withGateway(
    [json(400, OPENAI_REJECTION), RESPONSES_TOOL_CALL],
    async () => {
      events = await ask(config);
    },
  );
  assert.deepEqual(
    sent.map(request => request.path),
    ['/v1/chat/completions', '/v1/responses'],
  );
  assert.ok(Array.isArray(sent[1].body.input));
  assert.equal(sent[1].body.store, false);
  assert.deepEqual(toolCallIds(events), ['call_1']);
  assert.equal(events.at(-1)?.type, 'done');

  const later = await withGateway(
    [sse('event: x\ndata: {"type":"response.completed"}\n\n')],
    async () => {
      await ask(config);
    },
  );
  assert.deepEqual(
    later.map(request => request.path),
    ['/v1/responses'],
  );
});

test('gateway: without /responses, the request runs on /chat/completions without reasoning', async () => {
  const config = { ...GATEWAY, model: 'gpt-6-no-responses-endpoint' };
  let events: ProviderStreamEvent[] = [];
  const sent = await withGateway(
    [
      json(400, OPENAI_REJECTION),
      json(404, { error: 'Not Found' }),
      CHAT_TOOL_CALL(),
    ],
    async () => {
      events = await ask(config);
    },
  );
  assert.deepEqual(
    sent.map(request => request.path),
    ['/v1/chat/completions', '/v1/responses', '/v1/chat/completions'],
  );
  assert.equal('reasoning_effort' in sent[0].body, false);
  assert.equal(sent[2].body.reasoning_effort, 'none');
  assert.ok(Array.isArray(sent[2].body.tools));
  assert.deepEqual(toolCallIds(events), ['call_2']);

  const later = await withGateway([CHAT_TOOL_CALL()], async () => {
    await ask(config);
  });
  assert.equal(later.length, 1);
  assert.equal(later[0].body.reasoning_effort, 'none');
});

test('gateway: another 400 is reported once, without changing format', async () => {
  const config = { ...GATEWAY, model: 'gpt-6-other-error' };
  let events: ProviderStreamEvent[] = [];
  const sent = await withGateway(
    [
      json(400, {
        error: { message: 'Invalid schema for function get_agents' },
      }),
    ],
    async () => {
      events = await ask(config);
    },
  );
  assert.equal(sent.length, 1);
  const error = events.find(event => event.type === 'error');
  assert.ok(
    error && error.type === 'error' && /Invalid schema/.test(error.message),
  );
  assert.equal(initialWireFormat(config), 'chat');
});

test('gateway: a failed /responses attempt is reported and not remembered', async () => {
  const config = { ...GATEWAY, model: 'gpt-6-responses-fails' };
  let events: ProviderStreamEvent[] = [];
  const sent = await withGateway(
    [
      json(400, OPENAI_REJECTION),
      json(400, { error: { message: 'Unsupported input item' } }),
    ],
    async () => {
      events = await ask(config);
    },
  );
  assert.equal(sent.length, 2);
  const error = events.find(event => event.type === 'error');
  assert.ok(
    error &&
      error.type === 'error' &&
      /Unsupported input item/.test(error.message),
  );
  assert.equal(initialWireFormat(config), 'chat');
});

test('gateway: a working /chat/completions endpoint is sent one unchanged request', async () => {
  const config = { ...GATEWAY, model: 'gpt-5.5-works-on-chat' };
  let events: ProviderStreamEvent[] = [];
  const sent = await withGateway([CHAT_TOOL_CALL()], async () => {
    events = await ask(config);
  });
  assert.deepEqual(
    sent.map(request => request.path),
    ['/v1/chat/completions'],
  );
  assert.equal('reasoning_effort' in sent[0].body, false);
  assert.deepEqual(toolCallIds(events), ['call_2']);
});

// --- models /responses does not serve, on the OpenAI API ------------------------------------------

// Recorded from the OpenAI API on 2026-12-22.
const CHAT_ONLY_REJECTION = {
  error: {
    code: 'model_not_found',
    message:
      "The requested model 'gpt-5-search-api' is not supported with the Responses API.",
    param: 'model',
    type: 'invalid_request_error',
  },
};

test('isChatOnlyModelRejection: matches the OpenAI rejection, not an unknown model', () => {
  assert.equal(
    isChatOnlyModelRejection(400, JSON.stringify(CHAT_ONLY_REJECTION)),
    true,
  );
  assert.equal(
    isChatOnlyModelRejection(
      400,
      JSON.stringify({
        error: {
          code: 'model_not_found',
          message: 'The model `gpt-9` does not exist.',
        },
      }),
    ),
    false,
  );
});

test('OpenAI: a model /responses does not serve moves to /chat/completions, and stays there', async () => {
  const config = {
    ...GATEWAY,
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-5-search-api-test',
  };
  assert.equal(initialWireFormat(config), 'responses');
  let events: ProviderStreamEvent[] = [];
  const sent = await withGateway(
    [json(400, CHAT_ONLY_REJECTION), CHAT_TOOL_CALL()],
    async () => {
      events = await ask(config);
    },
  );
  assert.deepEqual(
    sent.map(request => request.path),
    ['/v1/responses', '/v1/chat/completions'],
  );
  assert.ok(Array.isArray(sent[1].body.messages));
  assert.deepEqual(toolCallIds(events), ['call_2']);
  assert.equal(initialWireFormat(config), 'chat');
});

test('OpenAI: another /responses 400 is reported, without trying /chat/completions', async () => {
  const config = {
    ...GATEWAY,
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-6-bad-input',
  };
  let events: ProviderStreamEvent[] = [];
  const sent = await withGateway(
    [
      json(400, {
        error: { message: 'Invalid schema for function get_agents' },
      }),
    ],
    async () => {
      events = await ask(config);
    },
  );
  assert.equal(sent.length, 1);
  assert.ok(events.some(event => event.type === 'error'));
  assert.equal(initialWireFormat(config), 'responses');
});
