import { errors } from '@opensearch-project/opensearch';
import type { OpenSearchDashboardsResponseFactory } from 'opensearch-dashboards/server';
import { CTI_REGISTRATION_ERROR_SOURCE } from '../../../common/cti-registration-error';

/**
 * Whether a request to the indexer failed, such as a `circuit_breaking_exception`
 * of an indexer under memory pressure. Every error of the indexer client extends
 * `OpenSearchClientError`; the CTI Console requests use axios, whose errors do not.
 */
export function isIndexerError(error: unknown): boolean {
  return error instanceof errors.OpenSearchClientError;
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
