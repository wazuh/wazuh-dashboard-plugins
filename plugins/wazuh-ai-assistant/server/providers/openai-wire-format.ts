import { ProviderConfig } from '../../common/types';
import { trimTrailingSlash } from './types';
import { usesOpenAiResponses } from './openai-responses';

/**
 * Which request format the `openai_compatible` adapter sends to a provider:
 * - `chat`: `/chat/completions`, the format every OpenAI-compatible endpoint implements.
 * - `responses`: `/responses` (openai-responses.ts). OpenAI's reasoning models reject function
 *   tools on `/chat/completions`, so their requests must go here.
 * - `chat-without-reasoning`: `/chat/completions` with `reasoning_effort: 'none'`, the other
 *   remedy OpenAI's error names, for an endpoint that serves such a model but has no `/responses`.
 *   The model then answers without reasoning, which is better than not answering.
 *
 * OpenAI's own API starts on `responses`. Any other endpoint (a gateway such as LiteLLM or Azure
 * OpenAI may serve the same models) starts on `chat`, so endpoints that work today are unchanged,
 * and moves on only when the provider rejects the request with that specific error.
 */
export type WireFormat = 'chat' | 'responses' | 'chat-without-reasoning';

/**
 * Format learned for a base URL and model in this process, so only the first request after a
 * restart pays for the rejected attempt. Same scope and reasoning as temperature-fallback.ts's
 * cache: a model does not change its supported endpoints while the server runs.
 */
const learnedWireFormat = new Map<string, WireFormat>();

function cacheKey(config: ProviderConfig): string {
  return `${trimTrailingSlash(config.baseUrl)}::${config.model}`;
}

/** The format the first request for this provider and model is sent in. */
export function initialWireFormat(config: ProviderConfig): WireFormat {
  if (usesOpenAiResponses(config.baseUrl)) {
    return 'responses';
  }
  return learnedWireFormat.get(cacheKey(config)) ?? 'chat';
}

/** The endpoint path of each format, appended to the configured base URL. */
export function wireFormatPath(format: WireFormat): string {
  return format === 'responses' ? 'responses' : 'chat/completions';
}

/**
 * True for the rejection OpenAI's reasoning models give to function tools on `/chat/completions`:
 * HTTP 400 naming `reasoning_effort` and pointing to `/responses`. Two wordings were seen on the
 * OpenAI API (2026-12-21), both containing these two markers:
 *  - "Function tools with reasoning_effort are not supported for <model> in /v1/chat/completions.
 *    To use function tools, use /v1/responses or set reasoning_effort to 'none'."
 *  - "On this model, function tools conflict with the default 'reasoning_effort' in Chat
 *    Completions. [...] check whether /v1/responses supports your model and settings."
 * Gateways that wrap the upstream error (LiteLLM prefixes its own text) keep the message, so the
 * body text is searched rather than parsed against one JSON shape. Requiring both markers keeps
 * unrelated 400s (a bad tool schema, an unknown model) on their own error.
 */
export function isResponsesRequiredRejection(
  status: number,
  bodyText: string,
): boolean {
  return (
    status === 400 &&
    /reasoning_effort/i.test(bodyText) &&
    /\/responses\b/i.test(bodyText)
  );
}

/** True when the endpoint does not exist on this server: the gateway has no `/responses`. */
function isMissingEndpoint(status: number): boolean {
  return status === 404 || status === 405 || status === 501;
}

function logLearnedWireFormat(
  config: ProviderConfig,
  format: WireFormat,
): void {
  console.debug(
    `[wazuh-ai-assistant] Provider ${config.baseUrl} (model ${config.model}) rejected function ` +
      `tools on /chat/completions; using the ${format} request format for this process.`,
  );
}

/** Rebuilds a response whose body was already read, so the caller can still read it. */
function replay(response: Response, bodyText: string): Response {
  return new Response(bodyText, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
}

/**
 * Sends the request in `format` and, when a Chat Completions request gets the rejection
 * `isResponsesRequiredRejection` describes, sends it again on `/responses`, then, if the endpoint
 * has none, on Chat Completions without reasoning. Returns the response to read and the format it
 * is in. Every other response, success or error, is returned unchanged for the caller's own error
 * handling. A format is remembered only once a request in it succeeds.
 */
export async function fetchWithWireFormatFallback(
  config: ProviderConfig,
  format: WireFormat,
  attempt: (format: WireFormat) => Promise<Response>,
): Promise<{ response: Response; format: WireFormat }> {
  const first = await attempt(format);
  if (format !== 'chat' || first.status !== 400) {
    return { response: first, format };
  }
  const bodyText = await first.text().catch(() => '');
  if (!isResponsesRequiredRejection(first.status, bodyText)) {
    return { response: replay(first, bodyText), format };
  }

  let next: WireFormat = 'responses';
  let response = await attempt(next);
  if (isMissingEndpoint(response.status)) {
    // Drain the unused body so the connection is released.
    await response.text().catch(() => '');
    next = 'chat-without-reasoning';
    response = await attempt(next);
  }
  if (response.ok) {
    learnedWireFormat.set(cacheKey(config), next);
    logLearnedWireFormat(config, next);
  }
  return { response, format: next };
}
