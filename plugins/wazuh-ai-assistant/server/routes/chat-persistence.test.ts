/** @jest-environment node */
import { ByteSizeValue } from '@osd/config-schema';
import supertest from 'supertest';
import { Router } from '../../../../src/core/server/http/router/router';
import { HttpServer } from '../../../../src/core/server/http/http_server';
import { loggingSystemMock } from '../../../../src/core/server/logging/logging_system.mock';
import {
  API_PATHS,
  CONVERSATION_MAX_FAILURE_REASON_LENGTH,
  CONVERSATION_MAX_MESSAGE_CONTENT_LENGTH,
  CONVERSATION_MAX_TABLE_ROWS,
  WAZUH_INDEXER_AI_ASSISTANT_SESSIONS_PATH,
} from '../../common/constants';
import { StreamEvent } from '../../common/types';
import * as providerRegistry from '../providers/registry';
import { reconstructConversation } from '../../common/chat-history';
import { registerChatRoutes } from './chat';
import {
  boundPersistedMessages,
  ChatPersistenceSession,
  persistChatEvents,
} from './chat-persistence';

const serverAddress = '127.0.0.1';
const port = 11008; // distinct from chat-preflight-errors.test.ts's 11007

const mockGetProvider = jest.fn();
const mockGetOrCreateSettings = jest.fn();
const mockGetCurrentUser = jest.fn();
const mockSearch = jest.fn();
const mockTransportRequest = jest.fn();

const context = {
  wazuh: { security: { getCurrentUser: mockGetCurrentUser } },
  wazuh_ai_assistant: {
    aiProviders: { get: mockGetProvider },
    assistantSettings: { getOrCreateSettings: mockGetOrCreateSettings },
  },
  core: {
    opensearch: {
      client: {
        asCurrentUser: {
          search: mockSearch,
          transport: { request: mockTransportRequest },
        },
      },
    },
  },
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const enhanceWithContext = (fn: (...args: any[]) => any) =>
  fn.bind(null, context);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let server: HttpServer, innerServer: any;

const STORED_PROVIDER = {
  attributes: { type: 'openai', name: 'OpenAI', model: 'gpt-4o' },
};

const DEFAULT_SETTINGS = {
  userCanOverride: true,
  privacyDefaultOn: false,
  privacyDefaultPerProvider: {},
  fieldPolicy: {},
};

function parseSseEvents(raw: string): StreamEvent[] {
  const events: StreamEvent[] = [];
  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('data:')) {
      continue;
    }
    const payload = trimmed.slice('data:'.length).trim();
    if (!payload) {
      continue;
    }
    events.push(JSON.parse(payload) as StreamEvent);
  }
  return events;
}

function mockAdapterEvents(events: StreamEvent[]) {
  const chatStream = jest.fn(async function* () {
    for (const event of events) {
      yield event;
    }
  });
  jest.spyOn(providerRegistry, 'getProviderAdapter').mockReturnValue({
    chatStream,
    testConnection: jest.fn(),
  } as unknown as ReturnType<typeof providerRegistry.getProviderAdapter>);
  return chatStream;
}

function countResponse(value: number) {
  return { body: { hits: { total: { value } } } };
}

function hitResponse(
  id: string,
  messages: unknown[],
  seqNo = 2,
  primaryTerm = 1,
  title = 'Existing chat',
) {
  return {
    body: {
      hits: {
        hits: [
          {
            _id: id,
            _seq_no: seqNo,
            _primary_term: primaryTerm,
            _source: {
              user: 'alice',
              title,
              created_at: '2026-01-01T00:00:00.000Z',
              updated_at: '2026-01-01T00:00:00.000Z',
              messages,
            },
          },
        ],
      },
    },
  };
}

function emptyHitResponse() {
  return { body: { hits: { hits: [] } } };
}

beforeAll(async () => {
  const config = {
    name: 'plugin_platform',
    host: serverAddress,
    maxPayload: new ByteSizeValue(1024 * 1024),
    port,
    ssl: { enabled: false },
    compression: { enabled: true },
    requestId: { allowFromAnyIp: true, ipAllowlist: [] },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any;

  server = new HttpServer(loggingSystemMock.create(), 'tests');
  const router = new Router(
    '',
    loggingSystemMock.create().get(),
    enhanceWithContext,
  );
  const { registerRouter, server: innerServerTest } = await server.setup(
    config,
  );
  innerServer = innerServerTest;

  registerChatRoutes(router, loggingSystemMock.create().get());
  registerRouter(router);

  await server.start();
});

afterAll(async () => {
  await server.stop();
});

beforeEach(() => {
  jest.restoreAllMocks();
  jest.resetAllMocks();
  mockGetProvider.mockResolvedValue(STORED_PROVIDER);
  mockGetOrCreateSettings.mockResolvedValue(DEFAULT_SETTINGS);
  mockGetCurrentUser.mockResolvedValue({ username: 'alice' });
});

describe(`POST ${API_PATHS.CHAT} server-side conversation persistence`, () => {
  test('without conversationId: creates a conversation, emits its id early, and persists the completed turn', async () => {
    mockSearch.mockResolvedValue(countResponse(0));
    mockTransportRequest
      .mockResolvedValueOnce({
        body: {
          id: 'conv-new-1',
          title: 'Show me active agents',
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:00.000Z',
          messages: [{ role: 'user', content: 'Show me active agents' }],
          version: '0:1',
        },
      })
      .mockResolvedValueOnce({
        body: {
          title: 'Show me active agents',
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:01.000Z',
          messages: [
            { role: 'user', content: 'Show me active agents' },
            { role: 'assistant', content: 'You have 3 active agents.' },
          ],
          version: '1:1',
        },
      });

    mockAdapterEvents([
      { type: 'delta', content: 'You have 3 ' },
      { type: 'delta', content: 'active agents.' },
      { type: 'done' },
    ]);

    const response = await supertest(innerServer.listener)
      .post(API_PATHS.CHAT)
      .send({
        providerId: 'openai',
        messages: [{ role: 'user', content: 'Show me active agents' }],
      })
      .expect(200);

    const events = parseSseEvents(response.text);

    // First event carries the newly created conversationId before any model delta.
    expect(events[0]).toEqual({
      type: 'conversation',
      conversationId: 'conv-new-1',
      version: '0:1',
    });

    // Final persistence emits the updated version with persisted: true right before done.
    const doneIdx = events.findIndex(event => event.type === 'done');
    expect(doneIdx).toBeGreaterThan(0);
    expect(events[doneIdx - 1]).toEqual({
      type: 'conversation',
      conversationId: 'conv-new-1',
      version: '1:1',
      persisted: true,
    });

    // Create POST happened first, then PUT persisted both user + assistant messages.
    expect(mockTransportRequest).toHaveBeenCalledTimes(2);
    expect(mockTransportRequest.mock.calls[0][0]).toMatchObject({
      method: 'POST',
      path: WAZUH_INDEXER_AI_ASSISTANT_SESSIONS_PATH,
      body: {
        title: 'Show me active agents',
      },
    });
    expect(mockTransportRequest.mock.calls[1][0]).toMatchObject({
      method: 'PUT',
      path: `${WAZUH_INDEXER_AI_ASSISTANT_SESSIONS_PATH}/conv-new-1`,
      body: {
        expected_version: '0:1',
      },
    });
    const finalMessages = mockTransportRequest.mock.calls[1][0].body.messages;
    expect(finalMessages).toHaveLength(2);
    expect(finalMessages[0]).toMatchObject({
      role: 'user',
      content: 'Show me active agents',
    });
    expect(finalMessages[1]).toMatchObject({
      role: 'assistant',
      content: 'You have 3 active agents.',
      providerId: 'openai',
      providerName: 'OpenAI',
      providerModel: 'gpt-4o',
    });
  });

  test('with existing conversationId: appends new turn without duplicating history', async () => {
    const existingMessages = [
      { role: 'user', content: 'First question' },
      { role: 'assistant', content: 'First answer' },
    ];
    mockSearch.mockResolvedValue(hitResponse('conv-1', existingMessages, 2, 1));
    mockTransportRequest
      // Pre-stream attach PUT for new user message
      .mockResolvedValueOnce({
        body: {
          title: 'Existing chat',
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:01.000Z',
          messages: [
            ...existingMessages,
            { role: 'user', content: 'Second question' },
          ],
          version: '3:1',
        },
      })
      // Post-stream PUT for completed assistant answer
      .mockResolvedValueOnce({
        body: {
          title: 'Existing chat',
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:02.000Z',
          messages: [
            ...existingMessages,
            { role: 'user', content: 'Second question' },
            { role: 'assistant', content: 'Second answer' },
          ],
          version: '4:1',
        },
      });

    mockAdapterEvents([
      { type: 'delta', content: 'Second answer' },
      { type: 'done' },
    ]);

    const response = await supertest(innerServer.listener)
      .post(API_PATHS.CHAT)
      .send({
        providerId: 'openai',
        conversationId: 'conv-1',
        expectedVersion: '2:1',
        messages: [
          { role: 'user', content: 'First question' },
          { role: 'assistant', content: 'First answer' },
          { role: 'user', content: 'Second question' },
        ],
      })
      .expect(200);

    const events = parseSseEvents(response.text);
    expect(events[0]).toEqual({
      type: 'conversation',
      conversationId: 'conv-1',
      version: '3:1',
    });

    // No POST create was called; only PUTs to conv-1.
    expect(
      mockTransportRequest.mock.calls.every(call => call[0].method === 'PUT'),
    ).toBe(true);
    const finalMessages = mockTransportRequest.mock.calls[1][0].body.messages;
    expect(
      finalMessages.map((m: { role: string; content: string }) => [
        m.role,
        m.content,
      ]),
    ).toEqual([
      ['user', 'First question'],
      ['assistant', 'First answer'],
      ['user', 'Second question'],
      ['assistant', 'Second answer'],
    ]);
  });

  test('with existing conversationId owned by another user (or missing): returns 404 before calling provider', async () => {
    mockSearch.mockResolvedValue(emptyHitResponse());
    const chatStream = mockAdapterEvents([{ type: 'done' }]);

    await supertest(innerServer.listener)
      .post(API_PATHS.CHAT)
      .send({
        providerId: 'openai',
        conversationId: 'other-users-conv',
        messages: [{ role: 'user', content: 'hi' }],
      })
      .expect(404);

    expect(chatStream).not.toHaveBeenCalled();
    expect(mockTransportRequest).not.toHaveBeenCalled();
  });

  test('with existing conversationId and unresolved owner: fails closed 403 before calling provider', async () => {
    mockGetCurrentUser.mockResolvedValue(undefined);
    const chatStream = mockAdapterEvents([{ type: 'done' }]);

    await supertest(innerServer.listener)
      .post(API_PATHS.CHAT)
      .send({
        providerId: 'openai',
        conversationId: 'conv-1',
        messages: [{ role: 'user', content: 'hi' }],
      })
      .expect(403);

    expect(chatStream).not.toHaveBeenCalled();
    expect(mockSearch).not.toHaveBeenCalled();
  });

  test('with existing conversationId and stale expectedVersion: returns 409 before calling provider', async () => {
    mockSearch.mockResolvedValue(
      hitResponse('conv-1', [{ role: 'user', content: 'old' }], 5, 1),
    );
    const chatStream = mockAdapterEvents([{ type: 'done' }]);

    const response = await supertest(innerServer.listener)
      .post(API_PATHS.CHAT)
      .send({
        providerId: 'openai',
        conversationId: 'conv-1',
        expectedVersion: '2:1',
        messages: [
          { role: 'user', content: 'old' },
          { role: 'user', content: 'new' },
        ],
      })
      .expect(409);

    expect(response.body.message).toMatch(/updated by another session/i);
    expect(chatStream).not.toHaveBeenCalled();
  });

  test('without conversationId when owner hit 500 conversation cap: returns 409 before calling provider', async () => {
    mockSearch.mockResolvedValue(countResponse(500));
    const chatStream = mockAdapterEvents([{ type: 'done' }]);

    const response = await supertest(innerServer.listener)
      .post(API_PATHS.CHAT)
      .send({
        providerId: 'openai',
        messages: [{ role: 'user', content: 'hi' }],
      })
      .expect(409);

    expect(response.body.message).toMatch(/maximum of 500 saved conversations/);
    expect(chatStream).not.toHaveBeenCalled();
  });

  test('mid-stream version conflict on final persist: re-fetches, merges, and retries once', async () => {
    const existingMessages = [{ role: 'user', content: 'Question 1' }];
    mockSearch
      // Initial attach lookup (already has Question 1, so no pre-stream PUT needed)
      .mockResolvedValueOnce(hitResponse('conv-1', existingMessages, 2, 1))
      // Conflict re-fetch (another tab renamed or appended)
      .mockResolvedValueOnce(
        hitResponse('conv-1', existingMessages, 3, 1, 'Renamed title'),
      );

    mockTransportRequest
      // First PUT hits 409 version conflict
      .mockRejectedValueOnce(
        Object.assign(new Error('version conflict'), { statusCode: 409 }),
      )
      // Retry PUT with fresh version 3:1 succeeds
      .mockResolvedValueOnce({
        body: {
          title: 'Renamed title',
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:02.000Z',
          messages: [
            { role: 'user', content: 'Question 1' },
            { role: 'assistant', content: 'Answer 1' },
          ],
          version: '4:1',
        },
      });

    mockAdapterEvents([
      { type: 'delta', content: 'Answer 1' },
      { type: 'done' },
    ]);

    const response = await supertest(innerServer.listener)
      .post(API_PATHS.CHAT)
      .send({
        providerId: 'openai',
        conversationId: 'conv-1',
        messages: [{ role: 'user', content: 'Question 1' }],
      })
      .expect(200);

    const events = parseSseEvents(response.text);
    const doneIdx = events.findIndex(event => event.type === 'done');
    expect(doneIdx).toBeGreaterThan(0);
    expect(events[doneIdx - 1]).toEqual({
      type: 'conversation',
      conversationId: 'conv-1',
      version: '4:1',
      persisted: true,
    });
    expect(mockTransportRequest).toHaveBeenCalledTimes(2);
    expect(mockTransportRequest.mock.calls[1][0].body.expected_version).toBe(
      '3:1',
    );
    expect(mockTransportRequest.mock.calls[1][0].body.title).toBeUndefined();
  });

  test('provider error mid-stream: persists partial answer with failureReason and still emits provider error', async () => {
    mockSearch.mockResolvedValue(countResponse(0));
    mockTransportRequest
      .mockResolvedValueOnce({
        body: {
          id: 'conv-err-1',
          title: 'Run check',
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:00.000Z',
          messages: [{ role: 'user', content: 'Run check' }],
          version: '0:1',
        },
      })
      .mockResolvedValueOnce({
        body: {
          title: 'Run check',
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:01.000Z',
          messages: [
            { role: 'user', content: 'Run check' },
            {
              role: 'assistant',
              content: 'Partial text',
              failureReason: 'Upstream gateway timeout',
              failureStatus: 504,
            },
          ],
          version: '1:1',
        },
      });

    mockAdapterEvents([
      { type: 'delta', content: 'Partial text' },
      {
        type: 'error',
        message: 'Upstream gateway timeout',
        providerStatus: 504,
      },
    ]);

    const response = await supertest(innerServer.listener)
      .post(API_PATHS.CHAT)
      .send({
        providerId: 'openai',
        messages: [{ role: 'user', content: 'Run check' }],
      })
      .expect(200);

    const events = parseSseEvents(response.text);
    const errEvent = events.find(event => event.type === 'error');
    expect(errEvent).toEqual({
      type: 'error',
      message: 'Upstream gateway timeout',
      providerStatus: 504,
    });
    expect(events.some(event => event.type === 'done')).toBe(false);

    const putMessages = mockTransportRequest.mock.calls[1][0].body.messages;
    expect(putMessages[1]).toMatchObject({
      role: 'assistant',
      content: 'Partial text',
      failureReason: 'Upstream gateway timeout',
      failureStatus: 504,
    });
  });

  test('persistence failure on done: emits SSE error instead of silently completing unpersisted', async () => {
    mockSearch.mockResolvedValue(countResponse(0));
    mockTransportRequest
      .mockResolvedValueOnce({
        body: {
          id: 'conv-fail-1',
          title: 'Hello',
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:00.000Z',
          messages: [{ role: 'user', content: 'Hello' }],
          version: '0:1',
        },
      })
      .mockRejectedValueOnce(new Error('indexer unavailable'));

    mockAdapterEvents([
      { type: 'delta', content: 'Hi there' },
      { type: 'done' },
    ]);

    const response = await supertest(innerServer.listener)
      .post(API_PATHS.CHAT)
      .send({
        providerId: 'openai',
        messages: [{ role: 'user', content: 'Hello' }],
      })
      .expect(200);

    const events = parseSseEvents(response.text);
    expect(events.some(event => event.type === 'done')).toBe(false);
    const errEvent = events.find(event => event.type === 'error');
    expect(errEvent).toBeDefined();
    if (errEvent && errEvent.type === 'error') {
      expect(errEvent.message).toMatch(/persist|save/i);
    }
  });

  test('with existing conversationId when user message was already persisted pre-send: skips redundant pre-stream PUT and avoids duplicates', async () => {
    const preSavedMessages = [
      { role: 'user', content: 'Already saved question' },
    ];
    mockSearch.mockResolvedValue(
      hitResponse('conv-pre', preSavedMessages, 1, 1),
    );
    mockTransportRequest.mockResolvedValueOnce({
      body: {
        title: 'Existing chat',
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:01.000Z',
        messages: [
          ...preSavedMessages,
          { role: 'assistant', content: 'Direct answer' },
        ],
        version: '2:1',
      },
    });

    mockAdapterEvents([
      { type: 'delta', content: 'Direct answer' },
      { type: 'done' },
    ]);

    const response = await supertest(innerServer.listener)
      .post(API_PATHS.CHAT)
      .send({
        providerId: 'openai',
        conversationId: 'conv-pre',
        expectedVersion: '1:1',
        messages: [{ role: 'user', content: 'Already saved question' }],
      })
      .expect(200);

    const events = parseSseEvents(response.text);
    expect(events[0]).toEqual({
      type: 'conversation',
      conversationId: 'conv-pre',
      version: '1:1',
    });

    // Only one PUT happened (at turn completion); no redundant pre-stream PUT.
    expect(mockTransportRequest).toHaveBeenCalledTimes(1);
    const savedMessages = mockTransportRequest.mock.calls[0][0].body.messages;
    expect(
      savedMessages.map((m: { role: string; content: string }) => [
        m.role,
        m.content,
      ]),
    ).toEqual([
      ['user', 'Already saved question'],
      ['assistant', 'Direct answer'],
    ]);
  });

  test('permission denial (403) during createConversation returns HTTP 403 before streaming', async () => {
    mockSearch.mockResolvedValue(countResponse(0));
    mockTransportRequest.mockRejectedValueOnce(
      Object.assign(
        new Error(
          'no permissions for [cluster:admin/ai_assistant/session/write] and User [name=alice]',
        ),
        { statusCode: 403 },
      ),
    );
    const chatStream = mockAdapterEvents([{ type: 'done' }]);

    const response = await supertest(innerServer.listener)
      .post(API_PATHS.CHAT)
      .send({
        providerId: 'openai',
        messages: [{ role: 'user', content: 'hi' }],
      })
      .expect(403);

    expect(response.body.message).toContain(
      'Missing indexer permission: cluster:admin/ai_assistant/session/write',
    );
    expect(chatStream).not.toHaveBeenCalled();
  });

  test('permission denial (403) during final persist on done emits SSE error with missing permission', async () => {
    mockSearch.mockResolvedValue(countResponse(0));
    mockTransportRequest
      .mockResolvedValueOnce({
        body: {
          id: 'conv-403',
          title: 'Hello',
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:00.000Z',
          messages: [{ role: 'user', content: 'Hello' }],
          version: '0:1',
        },
      })
      .mockRejectedValueOnce(
        Object.assign(
          new Error(
            'no permissions for [cluster:admin/ai_assistant/session/write] and User [name=alice]',
          ),
          { statusCode: 403 },
        ),
      );

    mockAdapterEvents([{ type: 'delta', content: 'Answer' }, { type: 'done' }]);

    const response = await supertest(innerServer.listener)
      .post(API_PATHS.CHAT)
      .send({
        providerId: 'openai',
        messages: [{ role: 'user', content: 'Hello' }],
      })
      .expect(200);

    const events = parseSseEvents(response.text);
    expect(events.some(event => event.type === 'done')).toBe(false);
    const errEvent = events.find(event => event.type === 'error');
    expect(errEvent).toBeDefined();
    if (errEvent && errEvent.type === 'error') {
      expect(errEvent.message).toContain(
        'Missing indexer permission: cluster:admin/ai_assistant/session/write',
      );
    }
  });
});

describe('persistChatEvents stream semantics', () => {
  const logger = loggingSystemMock.create().get();

  function makeSession(): ChatPersistenceSession {
    return {
      conversationId: 'conv-stream-1',
      owner: 'alice',
      version: '0:1',
      messages: [{ role: 'user', content: 'Show alerts', createdAt: 1000 }],
      provider: { id: 'openai', name: 'OpenAI', model: 'gpt-4o' },
      privacyEnabled: true,
    };
  }

  test('client abort mid-stream with partial content persists assistant turn with interrupted: true', async () => {
    mockTransportRequest.mockResolvedValueOnce({
      body: {
        title: 'Show alerts',
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:01.000Z',
        messages: [],
        version: '1:1',
      },
    });

    const controller = new AbortController();
    async function* partialSource(): AsyncGenerator<StreamEvent> {
      yield { type: 'delta', content: 'Partial ' };
      yield { type: 'delta', content: 'answer' };
      controller.abort();
    }

    const session = makeSession();
    const collected: StreamEvent[] = [];
    for await (const event of persistChatEvents(
      partialSource(),
      session,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      context as any,
      controller.signal,
      logger,
    )) {
      collected.push(event);
    }

    expect(collected[0]).toEqual({
      type: 'conversation',
      conversationId: 'conv-stream-1',
      version: '0:1',
    });
    expect(mockTransportRequest).toHaveBeenCalledTimes(1);
    const persisted = mockTransportRequest.mock.calls[0][0].body.messages;
    expect(persisted).toHaveLength(2);
    expect(persisted[1]).toMatchObject({
      role: 'assistant',
      content: 'Partial answer',
      interrupted: true,
      providerId: 'openai',
      privacyEnabled: true,
    });
  });

  test('client abort before any assistant content or table does not persist an empty assistant message', async () => {
    const controller = new AbortController();
    async function* emptyAbortSource(): AsyncGenerator<StreamEvent> {
      yield { type: 'status', message: 'Routing…', step: 'understanding' };
      controller.abort();
    }

    const session = makeSession();
    for await (const event of persistChatEvents(
      emptyAbortSource(),
      session,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      context as any,
      controller.signal,
      logger,
    )) {
      void event;
    }

    expect(mockTransportRequest).not.toHaveBeenCalled();
  });

  test('persists tool exchanges and row-clamped tables in reconstructConversation-compatible order', async () => {
    mockTransportRequest.mockResolvedValueOnce({
      body: {
        title: 'Show alerts',
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:01.000Z',
        messages: [],
        version: '1:1',
      },
    });

    const oversizedRows = Array.from(
      { length: CONVERSATION_MAX_TABLE_ROWS + 15 },
      (_, idx) => ({ id: idx }),
    );
    async function* toolSource(): AsyncGenerator<StreamEvent> {
      yield {
        type: 'tool_call',
        toolCall: {
          id: 'tc-1',
          name: 'search_wazuh_data',
          arguments: { index: 'alerts' },
        },
      };
      yield {
        type: 'table',
        spec: {
          columns: [{ id: 'id', label: 'ID' }],
          rows: oversizedRows,
        },
      };
      yield {
        type: 'digest',
        toolCallId: 'tc-1',
        content: '{"total":115}',
      };
      // An empty table after a non-empty table must not overwrite the non-empty table.
      yield {
        type: 'table',
        spec: { columns: [{ id: 'id', label: 'ID' }], rows: [] },
      };
      yield { type: 'delta', content: 'Found 115 alerts.' };
      yield { type: 'done' };
    }

    const session = makeSession();
    const collected: StreamEvent[] = [];
    for await (const event of persistChatEvents(
      toolSource(),
      session,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      context as any,
      new AbortController().signal,
      logger,
    )) {
      collected.push(event);
    }

    expect(collected[collected.length - 1]).toEqual({ type: 'done' });
    const persisted = mockTransportRequest.mock.calls[0][0].body.messages;
    // user + assistant(toolCalls) + tool(digest) + assistant(prose + table)
    expect(persisted).toHaveLength(4);
    expect(persisted[1]).toMatchObject({
      role: 'assistant',
      content: '',
      toolCalls: [{ id: 'tc-1', name: 'search_wazuh_data' }],
    });
    expect(persisted[2]).toMatchObject({
      role: 'tool',
      toolCallId: 'tc-1',
      content: '{"total":115}',
      privacyEnabled: true,
    });
    expect(persisted[3].table.rows).toHaveLength(CONVERSATION_MAX_TABLE_ROWS);

    // Round-trip through common/chat-history.ts's reconstructConversation.
    const restored = reconstructConversation(persisted);
    expect(restored.messages).toHaveLength(2);
    expect(restored.messages[1].content).toBe('Found 115 alerts.');
    expect(restored.messages[1].table?.rows).toHaveLength(
      CONVERSATION_MAX_TABLE_ROWS,
    );
    expect(restored.turnRecords).toHaveLength(1);
    expect(restored.turnRecords[0].toolExchanges[0].digestContent).toBe(
      '{"total":115}',
    );
  });
});

describe('boundPersistedMessages', () => {
  test('clamps message content, failureReason, and table row count to shared limits', () => {
    const result = boundPersistedMessages([
      {
        role: 'assistant',
        content: 'x'.repeat(CONVERSATION_MAX_MESSAGE_CONTENT_LENGTH + 50),
        failureReason: 'e'.repeat(CONVERSATION_MAX_FAILURE_REASON_LENGTH + 25),
        table: {
          columns: [{ id: 'a', label: 'A' }],
          rows: Array.from(
            { length: CONVERSATION_MAX_TABLE_ROWS + 10 },
            (_, i) => ({
              a: i,
            }),
          ),
        },
      },
    ]);

    expect(result[0].content).toHaveLength(
      CONVERSATION_MAX_MESSAGE_CONTENT_LENGTH,
    );
    expect(result[0].failureReason).toHaveLength(
      CONVERSATION_MAX_FAILURE_REASON_LENGTH,
    );
    expect(result[0].table?.rows).toHaveLength(CONVERSATION_MAX_TABLE_ROWS);
  });
});
