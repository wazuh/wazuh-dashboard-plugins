import {
  IOpenSearchDashboardsResponse,
  Logger,
  OpenSearchDashboardsRequest,
  OpenSearchDashboardsResponseFactory,
  RequestHandlerContext,
} from '../../../../src/core/server';
import {
  buildConversationTitle,
  ChatHistoryMessage,
  ToolExchange,
} from '../../common/chat-history';
import {
  CONVERSATION_MAX_FAILURE_REASON_LENGTH,
  CONVERSATION_MAX_MESSAGE_CONTENT_LENGTH,
  CONVERSATION_MAX_MESSAGES,
  CONVERSATION_MAX_SERIALIZED_BYTES,
  CONVERSATION_MAX_TABLE_ROWS,
  CONVERSATION_MAX_TITLE_LENGTH,
  CONVERSATION_OWNER_FALLBACK,
} from '../../common/constants';
import { mergeConversationMessages } from '../../common/conversation-merge';
import { describeError } from '../../common/errors';
import {
  ChatMessage,
  PersistedChatMessage,
  StreamEvent,
  TableSpec,
} from '../../common/types';
import {
  countConversations,
  createConversation,
  decodeVersion,
  encodeVersion,
  findConversationHit,
  StoredSession,
  updateConversation,
} from '../conversation-store';
import { isNotFoundError } from '../settings/opensearch-user';
import {
  conversationLimitReachedResponse,
  isVersionConflictError,
  MAX_CONVERSATIONS_PER_OWNER,
  ownerUnresolvedResponse,
  resolveOwner,
} from './conversations';
import {
  isPermissionDeniedError,
  permissionDeniedMessage,
} from './route-helpers';

const DEFAULT_UNTITLED_CONVERSATION = 'Untitled conversation';
const VERSION_CONFLICT_MESSAGE =
  'Conversation was updated by another session since you last loaded it. Refresh and retry.';

export interface ChatPersistenceProviderInfo {
  id: string;
  name?: string;
  model?: string;
}

export interface ChatPersistenceSession {
  conversationId: string;
  owner: string | undefined;
  version: string;
  messages: PersistedChatMessage[];
  provider: ChatPersistenceProviderInfo;
  privacyEnabled: boolean;
}

export type AttachConversationResult =
  | { ok: true; session: ChatPersistenceSession }
  | { ok: false; response: IOpenSearchDashboardsResponse };

function clampContent(content: string): string {
  return content.length > CONVERSATION_MAX_MESSAGE_CONTENT_LENGTH
    ? content.slice(0, CONVERSATION_MAX_MESSAGE_CONTENT_LENGTH)
    : content;
}

function clampTable(table?: TableSpec): TableSpec | undefined {
  if (!table) {
    return undefined;
  }
  return table.rows.length > CONVERSATION_MAX_TABLE_ROWS
    ? { ...table, rows: table.rows.slice(0, CONVERSATION_MAX_TABLE_ROWS) }
    : table;
}

function serializedBytes(value: unknown): number {
  const json = JSON.stringify(value);
  return typeof TextEncoder === 'function'
    ? new TextEncoder().encode(json).length
    : json.length;
}

/**
 * Enforces the same message-count and serialized-byte budgets as `common/chat-history.ts`'s
 * `toPersistedMessages`, keeping the newest tail so server-side writes never exceed OSD's
 * payload cap or the conversation schema's `CONVERSATION_MAX_MESSAGES` limit.
 */
export function boundPersistedMessages(
  messages: PersistedChatMessage[],
): PersistedChatMessage[] {
  const recent =
    messages.length > CONVERSATION_MAX_MESSAGES
      ? messages.slice(messages.length - CONVERSATION_MAX_MESSAGES)
      : messages;

  const clamped = recent.map(message => ({
    ...message,
    content: clampContent(message.content),
    ...(message.table ? { table: clampTable(message.table) } : {}),
    ...(message.failureReason
      ? {
          failureReason: message.failureReason.slice(
            0,
            CONVERSATION_MAX_FAILURE_REASON_LENGTH,
          ),
        }
      : {}),
  }));

  if (serializedBytes(clamped) <= CONVERSATION_MAX_SERIALIZED_BYTES) {
    return clamped;
  }

  // Drop oldest entries until within the serialized byte budget, always keeping at least the
  // newest entry.
  const kept: PersistedChatMessage[] = [];
  let total = 2; // '[]'
  for (let index = clamped.length - 1; index >= 0; index -= 1) {
    const entry = clamped[index];
    const entryBytes = serializedBytes(entry) + 1;
    if (
      kept.length > 0 &&
      total + entryBytes > CONVERSATION_MAX_SERIALIZED_BYTES
    ) {
      break;
    }
    kept.push(entry);
    total += entryBytes;
  }
  kept.reverse();
  return kept;
}

function toIncomingPersistedMessages(
  messages: ChatMessage[],
  nowMs: number,
): PersistedChatMessage[] {
  return messages
    .filter(message => message.role !== 'system')
    .map(message => ({
      role: message.role,
      content: clampContent(message.content),
      createdAt: nowMs,
      ...(message.toolCalls ? { toolCalls: message.toolCalls } : {}),
      ...(message.toolCallId ? { toolCallId: message.toolCallId } : {}),
      ...(message.vendorExtras ? { vendorExtras: message.vendorExtras } : {}),
      ...(message.privacyEnabled !== undefined
        ? { privacyEnabled: message.privacyEnabled }
        : {}),
    }));
}

function buildTitleFromPersisted(messages: PersistedChatMessage[]): string {
  const historyLike: ChatHistoryMessage[] = messages.map((message, index) => ({
    id: `init-${index}`,
    role: message.role,
    content: message.content,
    createdAt: message.createdAt ?? Date.now(),
  }));
  const title = buildConversationTitle(
    historyLike,
    DEFAULT_UNTITLED_CONVERSATION,
  );
  return title.slice(0, CONVERSATION_MAX_TITLE_LENGTH);
}

/**
 * Resolves the conversation a `POST /api/wazuh_ai_assistant/chat` request writes to before
 * streaming starts:
 * - When `conversationId` is supplied: enforces owner resolution (403), owner-scoped lookup
 *   (404), and optional `expectedVersion` optimistic concurrency (409), then merges any new
 *   incoming messages onto the stored transcript without duplicates.
 * - When `conversationId` is omitted: enforces the per-owner 500-conversation cap (409) and
 *   atomically creates a new conversation carrying the incoming user message(s).
 */
export async function attachOrCreateConversation(args: {
  context: RequestHandlerContext;
  request: OpenSearchDashboardsRequest;
  response: OpenSearchDashboardsResponseFactory;
  conversationId?: string;
  expectedVersion?: string;
  incomingMessages: ChatMessage[];
  provider: ChatPersistenceProviderInfo;
  privacyEnabled: boolean;
}): Promise<AttachConversationResult> {
  const {
    context,
    request,
    response,
    conversationId,
    expectedVersion,
    incomingMessages,
    provider,
    privacyEnabled,
  } = args;

  const incomingPersisted = toIncomingPersistedMessages(
    incomingMessages,
    Date.now(),
  );

  if (conversationId !== undefined) {
    const owner = await resolveOwner(context, request);
    if (owner === undefined) {
      return { ok: false, response: ownerUnresolvedResponse(response) };
    }

    const existing = await findConversationHit(context, owner, conversationId);
    if (!existing) {
      return { ok: false, response: response.notFound() };
    }

    const currentVersion = encodeVersion(existing.seqNo, existing.primaryTerm);
    if (
      expectedVersion &&
      decodeVersion(expectedVersion) &&
      expectedVersion !== currentVersion
    ) {
      return {
        ok: false,
        response: response.customError({
          statusCode: 409,
          body: { message: VERSION_CONFLICT_MESSAGE },
        }),
      };
    }

    const merged = mergeConversationMessages(
      existing.source.messages,
      incomingPersisted,
    ) as PersistedChatMessage[];

    // Only write before streaming if the incoming request actually added new message(s) beyond
    // what is already stored (e.g. a direct API caller or a client that skipped pre-send save).
    if (merged.length > existing.source.messages.length) {
      const bounded = boundPersistedMessages(merged);
      try {
        const written = await updateConversation(
          context,
          existing.id,
          { messages: bounded },
          currentVersion,
        );
        return {
          ok: true,
          session: {
            conversationId: existing.id,
            owner,
            version: written.version,
            messages: bounded,
            provider,
            privacyEnabled,
          },
        };
      } catch (error) {
        if (isVersionConflictError(error)) {
          return {
            ok: false,
            response: response.customError({
              statusCode: 409,
              body: { message: VERSION_CONFLICT_MESSAGE },
            }),
          };
        }
        if (isNotFoundError(error)) {
          return { ok: false, response: response.notFound() };
        }
        throw error;
      }
    }

    return {
      ok: true,
      session: {
        conversationId: existing.id,
        owner,
        version: currentVersion,
        messages: existing.source.messages,
        provider,
        privacyEnabled,
      },
    };
  }

  // No conversationId supplied: create a new conversation owned by the caller before streaming so
  // the turn can never complete unpersisted.
  const owner = await resolveOwner(context, request);
  const countOwner = owner ?? CONVERSATION_OWNER_FALLBACK;
  const existingCount = await countConversations(context, countOwner);
  if (existingCount >= MAX_CONVERSATIONS_PER_OWNER) {
    return { ok: false, response: conversationLimitReachedResponse(response) };
  }

  const bounded = boundPersistedMessages(incomingPersisted);
  const title = buildTitleFromPersisted(bounded);
  let created;
  try {
    created = await createConversation(context, {
      title,
      messages: bounded,
    });
  } catch (error) {
    if (isVersionConflictError(error)) {
      return {
        ok: false,
        response: conversationLimitReachedResponse(response),
      };
    }
    throw error;
  }

  return {
    ok: true,
    session: {
      conversationId: created.id,
      owner,
      version: created.version,
      messages: bounded,
      provider,
      privacyEnabled,
    },
  };
}

/**
 * Wraps the chat orchestration stream to guarantee every turn is persisted server-side:
 * - Emits `{ type: 'conversation', conversationId, version }` first so callers immediately know
 *   the conversation id.
 * - Accumulates assistant deltas, result tables, and tool exchanges as they stream.
 * - On `done`: persists the completed assistant turn (retrying once with merge on a mid-stream
 *   409 version conflict), emits `{ type: 'conversation', conversationId, version, persisted: true }`,
 *   and then forwards `done`. If persistence fails, emits an `error` event instead of `done` so
 *   a turn can never silently finish unpersisted.
 * - On `error`: best-effort persists the failed turn (`failureReason` / `failureStatus` plus any
 *   partial content/table), then forwards the original `error` event.
 * - On client abort / early termination without `done` or `error`: user message is already saved;
 *   if any partial assistant content or table was produced, best-effort persists it with
 *   `interrupted: true`.
 */
export async function* persistChatEvents(
  events: AsyncIterable<StreamEvent>,
  session: ChatPersistenceSession,
  context: RequestHandlerContext,
  _signal: AbortSignal,
  logger: Logger,
): AsyncGenerator<StreamEvent> {
  yield {
    type: 'conversation',
    conversationId: session.conversationId,
    version: session.version,
  };

  let assistantContent = '';
  let assistantTable: TableSpec | undefined;
  const toolExchanges: ToolExchange[] = [];
  let terminalHandled = false;

  const buildAssistantEntries = (opts: {
    interrupted?: boolean;
    failureReason?: string;
    failureStatus?: number;
  }): PersistedChatMessage[] => {
    const entries: PersistedChatMessage[] = [];
    for (const exchange of toolExchanges) {
      if (!exchange.digestContent) {
        continue;
      }
      entries.push({
        role: 'assistant',
        content: '',
        toolCalls: [exchange.toolCall],
      });
      entries.push({
        role: 'tool',
        toolCallId: exchange.toolCall.id,
        content: exchange.digestContent,
        ...(exchange.privacyEnabled !== undefined
          ? { privacyEnabled: exchange.privacyEnabled }
          : {}),
      });
    }

    const clampedTable = clampTable(assistantTable);
    entries.push({
      role: 'assistant',
      content: clampContent(assistantContent),
      createdAt: Date.now(),
      ...(clampedTable ? { table: clampedTable } : {}),
      ...(opts.interrupted ? { interrupted: true } : {}),
      ...(opts.failureReason
        ? {
            failureReason: opts.failureReason.slice(
              0,
              CONVERSATION_MAX_FAILURE_REASON_LENGTH,
            ),
            ...(opts.failureStatus
              ? { failureStatus: opts.failureStatus }
              : {}),
          }
        : {}),
      providerId: session.provider.id,
      ...(session.provider.name ? { providerName: session.provider.name } : {}),
      ...(session.provider.model
        ? { providerModel: session.provider.model }
        : {}),
      privacyEnabled: session.privacyEnabled,
    });
    return entries;
  };

  const persistAppend = async (
    extraMessages: PersistedChatMessage[],
  ): Promise<StoredSession> => {
    const candidate = boundPersistedMessages([
      ...session.messages,
      ...extraMessages,
    ]);
    try {
      const saved = await updateConversation(
        context,
        session.conversationId,
        { messages: candidate },
        session.version,
      );
      session.version = saved.version;
      session.messages = candidate;
      return saved;
    } catch (error) {
      if (!isVersionConflictError(error) || session.owner === undefined) {
        throw error;
      }
      // Mid-stream concurrent write (e.g. a rename or another tab's append): re-fetch, merge
      // without duplicating common history, and retry once against the fresh version.
      const fresh = await findConversationHit(
        context,
        session.owner,
        session.conversationId,
      );
      if (!fresh) {
        throw error;
      }
      const merged = boundPersistedMessages(
        mergeConversationMessages(
          fresh.source.messages,
          candidate,
        ) as PersistedChatMessage[],
      );
      const saved = await updateConversation(
        context,
        session.conversationId,
        { messages: merged },
        encodeVersion(fresh.seqNo, fresh.primaryTerm),
      );
      session.version = saved.version;
      session.messages = merged;
      return saved;
    }
  };

  try {
    for await (const event of events) {
      if (event.type === 'delta') {
        assistantContent += event.content;
        yield event;
        continue;
      }
      if (event.type === 'table') {
        if (event.spec.rows.length > 0) {
          assistantTable = event.spec;
        } else if (!assistantTable) {
          assistantTable = event.spec;
        }
        yield event;
        continue;
      }
      if (event.type === 'tool_call') {
        toolExchanges.push({
          toolCall: event.toolCall,
          privacyEnabled: session.privacyEnabled,
        });
        yield event;
        continue;
      }
      if (event.type === 'digest') {
        const exchange = toolExchanges.find(
          candidate => candidate.toolCall.id === event.toolCallId,
        );
        if (exchange) {
          exchange.digestContent = event.content;
        }
        yield event;
        continue;
      }
      if (event.type === 'done') {
        terminalHandled = true;
        try {
          const saved = await persistAppend(buildAssistantEntries({}));
          yield {
            type: 'conversation',
            conversationId: session.conversationId,
            version: saved.version,
            persisted: true,
          };
        } catch (error) {
          logger.error(
            `wazuhAiAssistant: failed to persist completed chat turn for conversation ${
              session.conversationId
            }: ${describeError(error)}`,
          );
          yield {
            type: 'error',
            message: isPermissionDeniedError(error)
              ? permissionDeniedMessage(error)
              : 'Failed to save the conversation turn. Your answer could not be persisted.',
          };
          return;
        }
        yield event;
        return;
      }
      if (event.type === 'error') {
        terminalHandled = true;
        try {
          const saved = await persistAppend(
            buildAssistantEntries({
              failureReason: event.message,
              failureStatus: event.providerStatus,
            }),
          );
          yield {
            type: 'conversation',
            conversationId: session.conversationId,
            version: saved.version,
            persisted: true,
          };
        } catch (error) {
          logger.error(
            `wazuhAiAssistant: failed to persist errored chat turn for conversation ${
              session.conversationId
            }: ${describeError(error)}`,
          );
        }
        yield event;
        return;
      }
      yield event;
    }
  } finally {
    if (
      !terminalHandled &&
      (assistantContent.length > 0 || assistantTable !== undefined)
    ) {
      try {
        await persistAppend(buildAssistantEntries({ interrupted: true }));
      } catch (error) {
        logger.error(
          `wazuhAiAssistant: failed to persist interrupted chat turn for conversation ${
            session.conversationId
          }: ${describeError(error)}`,
        );
      }
    }
  }
}
