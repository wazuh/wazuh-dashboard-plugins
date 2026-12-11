import type {
  OpenSearchDashboardsResponseFactory,
  RequestHandlerContext,
} from 'opensearch-dashboards/server';
import { evaluateCtiRegistrationPermission } from '../../services/cti-registration';
import { indexerErrorResponse } from './registration-errors';

/** `unknown`: the indexer could not answer the permission probe. */
export type CtiRegistrationAccess = 'allowed' | 'denied' | 'unknown';

/**
 * Whether the current user holds the indexer privilege that registering needs. The
 * routes that read or change the pending registration require it.
 */
export async function getCtiRegistrationAccess(
  context: RequestHandlerContext,
): Promise<CtiRegistrationAccess> {
  const permission = await evaluateCtiRegistrationPermission(
    context.core.opensearch.client,
  );
  if (!permission) {
    return 'unknown';
  }
  return permission.accessAllowed ? 'allowed' : 'denied';
}

/** Fails closed: 403 when denied, 503 when the probe could not be evaluated. */
export function ctiRegistrationAccessError(
  response: OpenSearchDashboardsResponseFactory,
  access: Exclude<CtiRegistrationAccess, 'allowed'>,
) {
  if (access === 'denied') {
    return response.forbidden({
      body: {
        message:
          'The current user lacks the privilege required to register this environment.',
      },
    });
  }
  // The probe asks the indexer, so a probe that could not be evaluated is an indexer failure
  return indexerErrorResponse(
    response,
    'The privilege required to register this environment could not be checked.',
  );
}
