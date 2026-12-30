import { IRouter, IScopedClusterClient } from 'opensearch-dashboards/server';
import { routes } from '../../../common/constants';
import type { CtiRegistrationStatusApiBody } from '../../../common/cti-registration-status-api';
import {
  getCtiSubscriptionStatus,
  resolveCtiOAuthClientId,
} from '../../services/cti-registration';
import { CtiConfigurationError } from '../../services/cti-registration/cti-console-url';
import { CtiRegistrationStore } from '../../services/cti-registration/cti-registration-store';
import { safeLog } from '../../services/cti-registration/safe-log';
import { triggerContentUpdateOnChange } from '../../services/cti-registration/trigger-content-update-on-change';
import {
  ctiRegistrationAccessError,
  getCtiRegistrationAccess,
} from './registration-access';
import { indexerErrorResponse, isIndexerError } from './registration-errors';

type StatusWithoutSubscriptionFields = Omit<
  CtiRegistrationStatusApiBody,
  'subscription'
>;

async function withSubscriptionFields(
  wazuhClient: IScopedClusterClient,
  environmentUuid: string,
  base: StatusWithoutSubscriptionFields,
): Promise<CtiRegistrationStatusApiBody> {
  const subscription = await getCtiSubscriptionStatus(wazuhClient);
  triggerContentUpdateOnChange(
    wazuhClient,
    environmentUuid,
    subscription,
  ).catch(error => {
    safeLog(
      'error',
      `Unexpected error triggering CTI content update for ${environmentUuid}: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  });

  return {
    ...base,
    // The Subscription card shows it as the environment ID in every state.
    // eslint-disable-next-line camelcase -- status API body uses snake_case
    environment_uid: environmentUuid,
    subscription,
  };
}

export const getCtiRegistrationStatusRoute = (router: IRouter) => {
  router.get(
    {
      path: routes.ctiRegistrationStatus,
      validate: {},
    },
    async (context, _request, response) => {
      try {
        const environmentUuid = await resolveCtiOAuthClientId();
        const wazuhClient = context.core.opensearch.client;
        const store = CtiRegistrationStore.getInstance();
        const rec = store.getStatus(environmentUuid);

        if (!rec) {
          return response.ok({
            body: await withSubscriptionFields(wazuhClient, environmentUuid, {
              registrationComplete: false,
              inProgress: false,
            }),
          });
        }

        if (rec.registrationComplete) {
          const completedBody = await withSubscriptionFields(
            wazuhClient,
            environmentUuid,
            {
              registrationComplete: true,
              inProgress: false,
            },
          );
          const subscriptionMessage = completedBody.subscription?.message;
          const confirmedUnregistered =
            Boolean(subscriptionMessage) && !subscriptionMessage?.is_registered;

          if (confirmedUnregistered) {
            store.clear(environmentUuid);
            return response.ok({
              body: { ...completedBody, registrationComplete: false },
            });
          }
          return response.ok({ body: completedBody });
        }

        // The code expired unconfirmed: drop it, and say so once so the dialog that
        // waited for it can tell the user instead of resetting with no message.
        if (Date.now() > rec.deviceAuthExpiresAtMs) {
          store.clear(environmentUuid);
          return response.ok({
            body: await withSubscriptionFields(wazuhClient, environmentUuid, {
              registrationComplete: false,
              inProgress: false,
              codeExpired: true,
            }),
          });
        }

        // The pending codes let anyone holding them finish or cancel the activation.
        const access = await getCtiRegistrationAccess(context);
        if (access === 'unknown') {
          return ctiRegistrationAccessError(response, access);
        }
        if (access === 'denied') {
          return response.ok({
            body: await withSubscriptionFields(wazuhClient, environmentUuid, {
              registrationComplete: false,
              inProgress: true,
            }),
          });
        }

        const now = Date.now();
        const expires_in_remaining_sec = Math.max(
          0,
          Math.floor((rec.deviceAuthExpiresAtMs - now) / 1000),
        );
        const pendingForSec = Math.max(
          0,
          Math.floor((now - rec.deviceAuthStartedAtMs) / 1000),
        );

        return response.ok({
          body: await withSubscriptionFields(wazuhClient, environmentUuid, {
            registrationComplete: false,
            inProgress: true,
            device_code: rec.device_code ?? undefined,
            user_code: rec.user_code,
            verification_uri: rec.verification_uri,
            verification_uri_complete: rec.verification_uri_complete,
            poll_interval_sec: rec.poll_interval_sec,
            expires_in_remaining_sec,
            /* eslint-disable camelcase -- status API body uses snake_case */
            pending_for_sec: pendingForSec,
            /* eslint-enable camelcase */
          }),
        });
      } catch (error) {
        // Reading the environment identifier asks the indexer with the credentials of the
        // dashboard. Its 401 or 403 is not the session of the user: forwarded as is, the
        // browser would redirect to the login page and come back, over and over.
        if (isIndexerError(error)) {
          return indexerErrorResponse(response);
        }

        const finalError =
          error instanceof Error
            ? error
            : typeof error === 'string'
            ? new Error(error)
            : new Error('Error reading CTI registration status');

        const statusCode =
          error instanceof CtiConfigurationError
            ? 500
            : (error as { statusCode?: number })?.statusCode ?? 503;

        return response.customError({
          statusCode,
          body: finalError,
        });
      }
    },
  );
};
