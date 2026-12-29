/**
 * Canonical chat contract shared between public/ (SSE client) and server/ (provider adapters).
 * The intelligence layer (intents, table builder) that produces `table` events is a later
 * phase; the `TableSpec` shape below is the extension point it will populate.
 */

import { ProviderType } from './constants';

export type ChatRole = 'system' | 'user' | 'assistant' | 'tool';

/**
 * Minimal JSON Schema subset the tool catalog is authored against: flat object schemas whose
 * properties are string/number/boolean/enum, or arrays of those. Enough for every read/mutation
 * tool in the catalog; anything more expressive (nested objects,
 * oneOf, etc.) is deliberately out of scope so the hand-rolled validator can stay small.
 */
export type JsonSchemaPrimitiveType = 'string' | 'number' | 'boolean';

export interface JsonSchemaPrimitive {
  type: JsonSchemaPrimitiveType;
  description?: string;
  enum?: Array<string | number>;
  /**
   * Marks a `string`-typed property whose canonical content is itself JSON-encoded text (today:
   * only search-wazuh-data.ts's `query_dsl`, a stringified OpenSearch request body — this file's
   * `JsonSchemaObject` has no nested-object property type to declare it against directly, see the
   * file header comment above). Two consumers key off this flag: wire-schema.ts's
   * `widenNumericTypes` widens the property's WIRE type to `["string","object"]` (marker stripped
   * before the schema reaches the provider — it is not a standard JSON Schema keyword) so a model
   * that naturally emits nested JSON as a live object isn't hard-rejected by provider-side
   * argument validation (e.g. Groq's), and server/tools/schema-validator.ts's `coerce` stringifies
   * an object-valued argument back to the declared `string` type once the call arrives. Absent
   * (the default) on every other string property, so an object emitted for e.g. `agent_name`
   * still fails validation instead of being silently accepted as a JSON-blob string that matches
   * nothing downstream.
   */
  jsonString?: true;
}

export interface JsonSchemaArray {
  type: 'array';
  description?: string;
  items: JsonSchemaPrimitive;
  /**
   * Minimal length-bounds extension (added for the stage-1 router's `route_question.categories`
   * param — server/tools/router.ts — which must express "pick 1-2 categories"). Enforced
   * server-side by schema-validator.ts's `validateArray`; passed through unchanged on both wire
   * formats by wire-schema.ts's `widenNumericTypes` (plain JSON Schema keywords OpenAI's and
   * Anthropic's function/tool parameter schemas both already accept verbatim — no adapter change
   * needed, see wire-schema.ts's comment). Optional so every existing array property (unaffected)
   * keeps compiling and behaving identically.
   */
  minItems?: number;
  maxItems?: number;
}

export type JsonSchemaProperty = JsonSchemaPrimitive | JsonSchemaArray;

export interface JsonSchemaObject {
  type: 'object';
  properties: Record<string, JsonSchemaProperty>;
  required?: string[];
}

/** OpenAI-shaped canonical tool definition; each adapter translates it to its own wire format. */
export interface ToolSpec {
  name: string;
  description: string;
  parameters: JsonSchemaObject;
}

/** A fully assembled tool call — arguments are already parsed, never partial JSON. */
export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
  /**
   * Vendor-specific fields the provider attached to the tool-call entry itself (sibling to
   * `id`/`type`/`function` on the wire), captured verbatim so a later round can echo them back.
   * Gemini's OpenAI-compatible endpoint is the motivating case: it requires `thought_signature`
   * to be replayed on the next request's `tool_calls[]` entry or the call is rejected with
   * "Function call is missing a thought_signature in functionCall parts" — but this is generic
   * passthrough, not a Gemini special case. Absent for every provider that doesn't send extras
   * (OpenAI, Groq, Bedrock, Ollama, ...), so re-serializing is a no-op for them.
   */
  vendorExtras?: Record<string, unknown>;
  /**
   * Same passthrough as `vendorExtras`, but for fields nested inside the tool call's `function`
   * object (name/arguments' sibling) rather than the tool-call entry itself — some providers
   * (Gemini included, depending on the exact wire revision) put their extra field there instead
   * of at the outer level, so both locations are captured independently and replayed back to
   * whichever one they came from.
   */
  functionVendorExtras?: Record<string, unknown>;
}

export type CanonicalToolChoice =
  | 'auto'
  | 'none'
  | 'required'
  | { name: string };

export interface ChatMessage {
  role: ChatRole;
  content: string;
  /** Set on assistant messages that invoked one or more tools; `content` may be empty then. */
  toolCalls?: ToolCall[];
  /** Set on role:'tool' messages: which ToolCall.id this result answers. */
  toolCallId?: string;
  /**
   * Vendor-specific fields the provider attached to the assistant message itself (not to a
   * specific tool call — see `ToolCall.vendorExtras` for that), captured verbatim so a LATER
   * ROUND WITHIN THE SAME TURN can echo them back (server/routes/chat.ts rebuilds its own
   * in-process `messages` accumulator from these while a multi-round turn is in flight).
   * Deliberately does NOT survive a turn boundary: `ToolExchange` (common/chat-history.ts), the
   * only thing that persists a tool call across turns/conversation reloads, has no field for it,
   * so a message-level extra is lost the moment the turn ends. That is an accepted limitation, not
   * a gap needing a fix -- every known case of a *required* extra (Gemini's `thought_signature`)
   * is a `ToolCall`-level field, not a message-level one, and `ToolCall.vendorExtras`/
   * `functionVendorExtras` DO survive the turn boundary (see their own doc comments above and
   * `ToolExchange`). Generic passthrough: absent, and therefore a no-op, for every provider that
   * never sends message-level extras.
   */
  vendorExtras?: Record<string, unknown>;
  /**
   * Wire-proof fix (build 7d822b465's residual, AI/qa/wire-proof-v35/capture.jsonl): replay-history
   * bookkeeping ONLY, never forwarded to the provider — every adapter's `to*Message` (e.g.
   * openai-compatible.ts's `toOpenAiMessage`) builds a fresh wire object field-by-field from a known
   * allowlist, so an extra field here is simply never one of the fields any adapter reads.
   *
   * True when the digest/prose this message carries was captured while privacy mode was ON for the
   * turn that produced it; `false` or ABSENT means it was captured with privacy OFF (a conversation
   * persisted by a build that predates this field also reads as absent, indistinguishable from
   * "off"). Set on a `role:'tool'` history message (the digest) and on a `role:'assistant'` PROSE
   * message (the model's own narration for that turn) — never meaningful on `role:'user'` (the
   * user's own question is a separate, already-documented residual, not dropped by this mechanism)
   * or `role:'system'`.
   *
   * Consulted by `common/chat-history.ts`'s `excludePrivacyOffHistory`, which BOTH
   * `buildOutgoingMessages` (client, courtesy/bandwidth) and `server/routes/chat.ts` (server, the
   * actual authority) call before any privacy-ON turn's history reaches the provider: only
   * `=== true` is trusted, so a missing/unknown flag fails CLOSED (excluded), never open. This
   * closes the specific wire-proven leak where a bare (non-dotted) real value with no shape a regex
   * can single out — most commonly `wazuh.agent.name` — survived the shape-scan-only replay path
   * because the field policy that would normally anonymize it only ever runs when a digest is
   * CREATED, not when a client-supplied one is replayed.
   */
  privacyEnabled?: boolean;
}

/** One client-held pseudonym mapping entry: a real value and
 * the synthetic token ("HOST_1", "IP_2", ...) standing in for it on the wire. Shared shape for the
 * chat request's `privacy.map` (below) and the `privacy_map` StreamEvent's `entries`. */
export interface PseudonymEntry {
  value: string;
  pseudonym: string;
}

export interface ChatRequest {
  messages: ChatMessage[];
  providerId: string;
  /**
   * Optional existing conversation id to attach this turn to. When omitted, `POST /chat`
   * creates a new conversation server-side owned by the requesting user, emits its id early in
   * the SSE stream via the `conversation` event, and persists the completed turn automatically
   * so no answer can finish unpersisted.
   */
  conversationId?: string;
  /**
   * Optional optimistic-concurrency token (see `ConversationRecord.version`) checked when
   * attaching to an existing `conversationId`. A stale token rejects with HTTP 409 before the
   * provider is called.
   */
  expectedVersion?: string;
  /**
   * Privacy mode: the pseudonym map is client-held and stateless server-side — every
   * request re-seeds the server's per-request pseudonymizer from `map`, and any NEW entries minted
   * during the turn are streamed back once via the `privacy_map` StreamEvent (below) for the
   * client to fold in before its next request. `enabled` is honored only when the resolved
   * settings (server/saved_objects — `wazuh-ai-assistant-settings`) allow user override; otherwise
   * the server-side default for the request's provider wins regardless of what is sent here.
   */
  privacy?: {
    enabled?: boolean;
    map?: PseudonymEntry[];
  };
}

export interface TableColumn {
  id: string;
  label: string;
}

/**
 * Client-side column-count budget for rendered result tables, so no table ever needs a horizontal
 * scrollbar: only the first MAX_VISIBLE_RESULT_COLUMNS of a `TableSpec.columns` list
 * render as visible table columns; the rest stay reachable through the row expander, since
 * buildTableSpec (server/tools/digest.ts) puts every spec-column field into each row object
 * regardless of visibility. Lives in common/ because BOTH sides consult it: result-table.tsx
 * applies it, and server/tools/catalog/visible-column-budget-coverage.test.ts asserts every
 * tool's severity column sits INSIDE it — a severity badge demoted past the budget is invisible,
 * which would be a "missing severity" defect.
 */
export const MAX_VISIBLE_RESULT_COLUMNS = 6;

export interface TableSpec {
  columns: TableColumn[];
  rows: Array<Record<string, unknown>>;
  /** If set, this column's values are rendered as severity EuiBadge instead of plain text. */
  severityColumn?: string;
  /**
   * "Open in Discover" support (result-table.tsx / discover-link.tsx): only ever present for a
   * table built from the Indexer path (server/tools/executor.ts's `executeIndexerRequest`) — the
   * Manager API path has no index/DSL concept, so its tables never carry this field. `index` is the
   * concrete index the search ran against (e.g. "wazuh-findings-v5*"); `dsl` is the executed query
   * clause (the guardrail-clamped `body.query`, not a `{query: ...}` wrapper) that the client
   * rison-encodes verbatim into the Discover link's custom filter.
   */
  discover?: {
    index: string;
    dsl: Record<string, unknown>;
  };
  /**
   * "Open in Ruleset Management" support (result-table.tsx / security-analytics-link.tsx): only
   * ever present for tools whose index is one of the wazuh-threatintel-* Ruleset Management
   * families (server/tools/executor.ts's `executeIndexerRequest`), which have no OSD index-pattern
   * saved object and so never resolve a `discover` link -- this is their equivalent deep link into
   * the actual Ruleset Management app instead. `url` is already fully built (app path + hash route
   * + `space` query param resolved from the executed result's own `space.name` values -- see
   * executor.ts's `resolveSpace` doc comment for the mixed-space fallback rule); the client only
   * needs to prepend the OSD basePath.
   */
  securityAnalyticsLink?: {
    label: string;
    url: string;
  };
  /**
   * Server-recorded provenance FACTS for the evidence popover, the sole
   * source the client may render index/time-range detail from — the client must never infer or
   * default any of this itself. Populated in server/tools/executor.ts's `executeIndexerRequest`
   * from exactly what it observed executing the query (absent entirely for a Manager-API table,
   * which has no index/DSL concept at all):
   *  - `index`: the concrete index queried (same value as `discover.index` above).
   *  - `requestedRange`/`effectiveRange`: the `{gte, lte}` pair read directly off the query DSL,
   *    before and after the 90-day lookback guardrail (`guardrails.ts`'s `clampLookbackWindow`)
   *    ran — via `common/discover-url.ts`'s `rangeBoundsFromDsl`, which is where "what window did
   *    this DSL state" is decided for the whole plugin (the "Open in Discover" link resolves its
   *    own openable window through `extractTimeRange`, a different entry point over the same one
   *    clause walk — see that module). `undefined` when the DSL carried no recognizable range
   *    clause at all, or only one-sided ones (most catalog tools have no time-range concept and
   *    never will), NOT a default. Where a DSL carries SEVERAL required range clauses these are
   *    their intersection, which is what the returned rows actually satisfied.
   *    The CLIENT never re-reads the DSL for any of this: tool-call-label.ts's
   *    `describeProvenance` renders these recorded fields and nothing else.
   *  - `clamped`: true only when `clampLookbackWindow` actually narrowed the query.
   *  - `toolCallId`: attached by server/routes/chat.ts (which is where the streaming tool call's
   *    id is in scope), not by the executor — it is what lets the client attribute this table to
   *    the exact one tool call that produced it, rather than to every call in a multi-call turn.
   *  - `executedAt`: the epoch ms the query actually ran at, recorded by the executor at creation
   *    time. A date-math bound ("now-90d") only means something
   *    relative to WHEN it ran -- resolving it against the render-time clock instead would show a
   *    restored conversation a window the query never ran against. `describeProvenance`
   *    (tool-call-label.ts) resolves date-math bounds against this stored instant, never against
   *    `Date.now()`. `undefined` only for a conversation persisted before this field existed --
   *    a date-math bound then stays unresolved, so the popover's "Time range:" line is simply
   *    OMITTED (never a fabricated absolute instant); the clamp badge still renders from the
   *    literal date-math bounds, since that path needs no absolute instant at all.
   */
  provenance?: {
    toolCallId?: string;
    index?: string;
    requestedRange?: { gte: string; lte: string };
    effectiveRange?: { gte: string; lte: string };
    clamped: boolean;
    executedAt?: number;
  };
}

/**
 * The three user-facing phases one turn moves through, in order. Deliberately a tiny, closed set
 * rather than one label per internal round: the reader needs to know WHAT the assistant is doing,
 * not how many provider round-trips the orchestrator budgeted. `understanding` covers the stage-1
 * routing call, `querying` each tool execution, `writing` the answer round that follows tool
 * results.
 * `thinking`: a round after routing has started reasoning (at most once per round).
 */
export type TurnStatusStep =
  | 'understanding'
  | 'querying'
  | 'writing'
  | 'thinking';

export interface StreamUsage {
  inputTokens?: number;
  outputTokens?: number;
}

export type StreamEvent =
  /**
   * `reasoningFallback`: set by openai-compatible.ts's reasoning-channel
   * fallback ONLY — the one path where a provider's raw deliberation text is surfaced as the
   * answer because no real `content` ever arrived. The client renders it like any delta;
   * server-side orchestration (chat.ts) uses the flag to keep deliberation text — which routinely
   * names a tool the model decided NOT to call — out of the deferred-offer interception. Optional
   * and absent everywhere else, so every other producer/consumer is untouched.
   */
  | { type: 'delta'; content: string; reasoningFallback?: true }
  | { type: 'table'; spec: TableSpec }
  /**
   * Emitted once per call, fully assembled server-side; the browser never sees partial JSON.
   * `messageVendorExtras`, when present, belongs on the assistant message this call is part of
   * (see `ChatMessage.vendorExtras`) rather than on the call itself — carried here because the
   * adapter never constructs a `ChatMessage` directly, only `StreamEvent`s.
   */
  | {
      type: 'tool_call';
      toolCall: ToolCall;
      messageVendorExtras?: Record<string, unknown>;
    }
  /**
   * Transient progress line (e.g. "querying Wazuh") shown between deltas while the engine works.
   */
  | {
      type: 'status';
      message: string;
      /**
       * Which user-facing STEP of the turn this status belongs to. The `message` above stays the
       * authoritative, always-present payload (server-authored English, unchanged for every
       * existing producer and for the eval harness that reads it); `step` is the optional,
       * translatable classification the browser prefers when it recognizes it — see
       * `public/components/chat/turn-status.ts`'s `describeTurnStatus`. A producer that emits no
       * `step` (retry.ts's rate-limit/invalid-tool-call notices) still renders exactly as before.
       */
      step?: TurnStatusStep;
      /**
       * Free-form subject of a `querying` step — the tool name whose call is executing. Rendered
       * inside the translated step label ("Querying get_agent_inventory…"); when absent the label
       * degrades to the generic "Querying your data…". Never a pseudonym-bearing value: a tool
       * NAME is catalog vocabulary, not customer data.
       */
      detail?: string;
    }
  /**
   * Privacy mode: every NEW pseudonym-map entry minted server-side this turn (not the ones
   * already seeded from the request's `privacy.map`), streamed once per turn before `done` so the
   * client's held map stays complete for its next request.
   */
  | { type: 'privacy_map'; entries: PseudonymEntry[] }
  /**
   * Digest-in-history support: the bounded digest JSON the model actually saw for one tool call
   * (pseudonym-form when privacy mode is on), emitted right after that call's `table` event so the
   * client can reconstruct the `[assistant{toolCalls}, tool{content}]` message pair this
   * `toolCallId` belongs to and re-send it as history on a later turn.
   */
  | { type: 'digest'; toolCallId: string; content: string }
  | { type: 'done'; usage?: StreamUsage }
  /**
   * The graceful-failure handoff (server/tools/suggest-discover-query.ts): emitted instead of a
   * table when the model determines the data the user asked about is out of reach for every tool
   * available to it — a blocked index, a filter search_wazuh_data cannot express within its rules,
   * or a time range beyond the 90-day maximum — rather than guessing or silently answering a
   * narrower question than the one asked. `index`/`dsl` are enough to build a Discover deep link
   * (see common/discover-url.ts's `buildDiscoverUrl`, the same helper the `table` event's
   * `TableSpec.discover` already uses) for the query the user should run themselves; `dsl` may
   * already have its field-level filters stripped down to index + time range only when their field
   * names could not be verified against the target index (see suggest-discover-query.ts's
   * `resolveSuggestedDsl` doc comment for why). `reason` is the model's own plain-language
   * explanation of what it could not check, shown to the user next to the link — but NOT always
   * verbatim: whenever `dsl` above lost field-level filters relative to what the model asked to
   * show, chat.ts appends a fixed disclosure sentence to `reason` so the two can never silently
   * diverge (the link would otherwise promise a filter it does not carry).
   */
  | {
      type: 'suggested_query';
      index: string;
      dsl: Record<string, unknown>;
      reason: string;
    }
  | {
      type: 'error';
      message: string;
      /** Status of a non-2xx provider response. The browser explains 401, 403, 404 and 429 and
       * keeps `message` as the details. Absent for out-of-credits and invalid tool calls. */
      providerStatus?: number;
    }
  /**
   * Session-expiry recovery UX (the dashboard's
   * 15-minute session TTL vs fully-quiescent idle tabs — an idle-out reader's next question 401s
   * with no explanation). Manufactured entirely CLIENT-side (public/services/chat-service.ts) when
   * the initial `POST /chat` itself returns HTTP 401 — the server never emits this as an actual SSE
   * frame, since a 401 on the request fails before the route handler starts streaming anything at
   * all; it exists in this shared union purely so chat-page.tsx's stream-consuming loop can treat
   * it as one more `StreamEvent` variant alongside the ones the server truly sends, instead of a
   * separate one-off signal. Carries no message: chat-page.tsx renders one fixed, translated
   * callout for every occurrence, unlike the free-form `error` variant above.
   */
  /**
   * Server-side conversation persistence notification (`server/routes/chat-persistence.ts`).
   * Emitted as the first SSE frame once `/chat` has created or attached to a conversation
   * (carrying its `conversationId` and current `version`), and emitted again with
   * `persisted: true` and the updated `version` after the turn is written to the conversation
   * store (immediately before `done`, or before `error` when failure persistence succeeds).
   */
  | {
      type: 'conversation';
      conversationId: string;
      version?: string;
      persisted?: boolean;
    }
  | { type: 'auth_expired' };

/**
 * Persistent conversations (server/routes/conversations.ts + server/saved_objects/
 * conversation.ts). `ConversationSummary` is what GET /conversations (the list route) returns per
 * item — deliberately WITHOUT `messages`, so listing a user's conversations never pulls every
 * transcript over the wire. `ConversationRecord` is the full shape returned by POST/GET-by-id/PUT.
 * Neither carries `owner`: it is a server-only, never-client-supplied stamp (see
 * server/routes/conversations.ts's `resolveOwner` doc comment) that the public API never echoes
 * back, so there is nothing here a client could tamper with.
 */
export interface ConversationSummary {
  id: string;
  title: string;
  updatedAt: string;
}

/** Response shape of the rename (PATCH) route (server/routes/conversations.ts) -- a
 * `ConversationSummary` plus the WRITE's own fresh optimistic-concurrency token (same
 * `encodeVersion` opaque string `ConversationRecord.version` carries). chat-page.tsx's
 * `handleRenameConversation` stamps `version` onto `conversationVersionRef` when the renamed
 * conversation is the active one, so the next auto-save's PUT does not 409 against a version this
 * rename just moved past. */
export interface ConversationRenameResult extends ConversationSummary {
  version: string;
}

/**
 * One message as a saved conversation stores it: a `ChatMessage` plus the two presentation fields a
 * resumed conversation needs in order to be the SAME conversation rather than a summary of one.
 *
 * Both are optional, and deliberately so: conversations saved before they existed simply lack them
 * and resume exactly as they did before (no migration — `messages` is stored as an opaque,
 * unindexed blob, see server/conversation-store.ts's `ConversationDocument`).
 *
 * What was lost without them: `createdAt` meant every message in a resumed conversation was stamped
 * with the moment of the resume, so a conversation from last week read as seconds old; and dropping
 * `table` meant the result tables disappeared, leaving the model's prose describing tables that were
 * no longer on screen (and taking "Open in Discover" with them).
 *
 * The MODEL-facing half of a turn is not a new field: the `[assistant{toolCalls}, tool{content}]`
 * pairs are persisted as ordinary `ChatMessage`s interleaved before the assistant's prose message,
 * exactly the shape `common/chat-history.ts`'s `buildOutgoingMessages` already sends on the wire, so
 * a resumed conversation can rebuild the tool history a follow-up question depends on.
 */
export interface PersistedChatMessage extends ChatMessage {
  /** Epoch milliseconds, as `Date.now()` produced it when the message was first shown. */
  createdAt?: number;
  /** The result table this message was displayed with, row-capped at save time. */
  table?: TableSpec;
  /** The answer was cut short (Stop, navigation, a dropped connection) rather than completed, so a
   * resumed conversation can label it instead of presenting a partial answer as a finished one. */
  interrupted?: boolean;
  /**
   * Why this turn FAILED, as the provider/orchestrator reported it (an `error` stream event's
   * message). Distinct from `interrupted`, which means "stopped, on purpose or by circumstance":
   * a failed turn never had a chance to finish at all.
   *
   * Persisted so the failure survives more than a dismissible banner above the transcript that the
   * next `handleSend` clears — without it, a conversation containing a failed turn would read,
   * both immediately afterwards and forever after a reload, as though the question had simply
   * never been asked. Set on `role:'assistant'` only.
   */
  failureReason?: string;
  /** The `providerStatus` of the error that failed this turn, so a reloaded conversation shows the
   * same explanation as the live one. Set only together with `failureReason`. */
  failureStatus?: number;
  /**
   * Which provider actually produced this message, stamped at turn start. All three are display
   * provenance, never re-sent to any provider (`buildOutgoingMessages` builds wire messages
   * field-by-field and reads none of them).
   *
   * `providerId` doubles as the per-conversation provider memory: resuming a conversation restores
   * the provider of its most recent assistant message that still exists (chat-page.tsx's
   * `applyLoadedConversation`), instead of silently answering the next follow-up with the default
   * provider — a different model, on the same thread, with no visible sign of the switch.
   * `providerName`/`providerModel` are copied rather than looked up, so a turn produced by a
   * provider that has since been renamed or deleted still reports what really answered it.
   */
  providerId?: string;
  providerName?: string;
  providerModel?: string;
}

export interface ConversationRecord extends ConversationSummary {
  createdAt: string;
  messages: PersistedChatMessage[];
  /**
   * Optimistic-concurrency token (without it, two tabs on the
   * same conversation would overwrite each other, last-write-wins). Opaque — encodes
   * OpenSearch's `seq_no`/`primary_term` pair (server/conversation-store.ts's `encodeVersion`) —
   * never parsed or compared client-side, only round-tripped: the client remembers the value from
   * the last GET/POST/PUT response it saw for this conversation and sends it back as
   * `expectedVersion` on its next PUT (server/routes/conversations.ts) so a write against a
   * since-changed document 409s instead of silently overwriting it. `undefined` only in the
   * defensive case where a version token could not be decoded (does not happen in practice, but
   * the type stays honest about it). Deliberately absent from `ConversationSummary` — the list
   * route never needs a version and still doesn't (only single-conversation
   * GET/POST/PUT round-trip it).
   */
  version?: string;
}

/**
 * Provider configuration as stored (server side). `apiKey` is never sent back to the browser;
 * see ProviderSummary for the shape exposed over the public CRUD API.
 */
export interface ProviderConfig {
  id: string;
  name: string;
  type: ProviderType;
  baseUrl: string;
  model: string;
  apiKey?: string;
  isDefault?: boolean;
}

/** Shape returned to the browser: apiKey is redacted to a boolean presence flag. */
export interface ProviderSummary {
  id: string;
  name: string;
  type: ProviderType;
  baseUrl: string;
  model: string;
  hasApiKey: boolean;
  isDefault: boolean;
}

export interface ProviderInput {
  name: string;
  type: ProviderType;
  baseUrl: string;
  model: string;
  /** Empty string on update means "keep the existing key". */
  apiKey?: string;
  isDefault?: boolean;
}

export interface ProviderTestResult {
  success: boolean;
  /** Time to the first content token (on failure, until the test gave up). */
  latencyMs: number;
  message?: string;
  /** No content within `PROVIDER_TEST_TIMEOUT_MS`; the client shows its own translated message. */
  timedOut?: boolean;
}
