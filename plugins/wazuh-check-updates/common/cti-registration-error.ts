/**
 * Where a CTI registration request failed. The server sends it in the
 * `attributes.source` of the error body, so the browser can name the cause
 * instead of blaming the CTI service for every failure.
 */
export const CTI_REGISTRATION_ERROR_SOURCE = {
  indexer: 'indexer',
  ctiConsole: 'cti_console',
} as const;

export type CtiRegistrationErrorSource =
  (typeof CTI_REGISTRATION_ERROR_SOURCE)[keyof typeof CTI_REGISTRATION_ERROR_SOURCE];

const SOURCES: readonly string[] = Object.values(CTI_REGISTRATION_ERROR_SOURCE);

/**
 * The source of a failed request (`HttpFetchError`), or undefined when its
 * response does not carry one: for example, a 500 raised before the route runs.
 */
export function getCtiRegistrationErrorSource(
  error: unknown,
): CtiRegistrationErrorSource | undefined {
  const source = (
    error as { body?: { attributes?: { source?: unknown } } } | undefined
  )?.body?.attributes?.source;
  return typeof source === 'string' && SOURCES.includes(source)
    ? (source as CtiRegistrationErrorSource)
    : undefined;
}
