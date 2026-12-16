interface ErrorWithStatus {
  message?: string;
  statusCode?: number;
  status?: number;
  output?: { statusCode?: number };
  meta?: { statusCode?: number };
  res?: { status?: number };
}

// What the clients of the indexer answer when they do not read an error from the body.
const GENERIC_CLIENT_MESSAGES = new Set([
  'Response Error',
  'Authentication Exception',
  'Forbidden',
  'Unauthorized',
]);

/** The HTTP status of an error of the indexer clients, or of a saved objects client one. */
export function getIndexerErrorStatus(error: unknown): number | undefined {
  const err = error as ErrorWithStatus | undefined;
  const status =
    err?.output?.statusCode ??
    err?.meta?.statusCode ??
    err?.statusCode ??
    err?.res?.status ??
    err?.status;
  return typeof status === 'number' ? status : undefined;
}

/**
 * Message of a failed request to the indexer for the health check detail. The indexer answers
 * a rejected login with a bare 401, so the clients only say `Response Error` or
 * `Authentication Exception`: name the cause and the next step instead.
 */
export function describeIndexerError(error: unknown): string {
  const status = getIndexerErrorStatus(error);
  const message =
    error instanceof Error
      ? error.message
      : (error as ErrorWithStatus | undefined)?.message ?? String(error);

  if (status === 401 || status === 403) {
    return `The indexer rejected the credentials of the dashboard (HTTP status ${status}). If the password of the indexer user changed, update it in the dashboard keystore and restart the dashboard.`;
  }
  if (status !== undefined && GENERIC_CLIENT_MESSAGES.has(message)) {
    return `The indexer answered with HTTP status ${status}.`;
  }
  return message;
}
