import type { OpenSearchDashboardsResponseFactory } from 'opensearch-dashboards/server';
import { CTI_REGISTRATION_ERROR_SOURCE } from '../../../common/cti-registration-error';

/** Errors of the indexer client: the indexer refused the request or did not answer. */
const INDEXER_CLIENT_ERRORS = new Set([
  'ResponseError',
  'ConnectionError',
  'TimeoutError',
  'NoLivingConnectionsError',
  'RequestAbortedError',
]);

/**
 * Whether a request to the indexer failed, such as a `circuit_breaking_exception`
 * of an indexer under memory pressure. The indexer client errors carry `meta`;
 * the CTI Console requests use axios, whose errors do not.
 */
export function isIndexerError(error: unknown): boolean {
  return (
    error instanceof Error &&
    INDEXER_CLIENT_ERRORS.has(error.name) &&
    'meta' in error
  );
}

/** 503 that tells the browser the indexer, not the CTI service, failed. */
export function indexerErrorResponse(
  response: OpenSearchDashboardsResponseFactory,
  message = 'The indexer did not answer or refused the request.',
) {
  return response.customError({
    statusCode: 503,
    body: {
      message,
      attributes: { source: CTI_REGISTRATION_ERROR_SOURCE.indexer },
    },
  });
}
