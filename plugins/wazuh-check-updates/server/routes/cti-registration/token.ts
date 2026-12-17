import { IRouter, RequestHandlerContext } from 'opensearch-dashboards/server';
import { schema } from '@osd/config-schema';
import { isAxiosError } from 'axios';
import { getWazuhCheckUpdatesServices } from '../../plugin-services';
import {
  CtiConfigurationError,
  getCtiToken,
  pollCtiToken,
  postContentManagerSubscription,
  resolveCtiOAuthClientId,
} from '../../services/cti-registration';
import {
  CtiRegistrationStore,
  parseDeviceAuthorizationForStore,
} from '../../services/cti-registration/cti-registration-store';
import {
  routes,
  CTI_OAUTH_DEVICE_GRANT_TYPE,
  CTI_REGISTRATION_COMPLETED_BODY,
} from '../../../common/constants';
import { resolveCtiVerificationLinks } from '../../../common/cti-verification-links';
import {
  ctiRegistrationAccessError,
  getCtiRegistrationAccess,
} from './registration-access';
import { indexerErrorResponse, isIndexerError } from './registration-errors';
import { CTI_REGISTRATION_ERROR_SOURCE } from '../../../common/cti-registration-error';

function isSuccessfulUpstreamDevicePoll(
  body: Record<string, unknown>,
): boolean {
  return typeof body.access_token === 'string' && body.access_token.length > 0;
}

type DevicePollOutcome =
  | { kind: 'ok'; body: Record<string, unknown> }
  | { kind: 'subscriptionFailed' };

/**
 * Device-code polls in flight, keyed by environment and device code. The CTI
 * console redeems a device code once: a second poll racing the one that
 * redeemed it gets `not_found`, which would otherwise read as a failed
 * registration. Concurrent polls for the same code share one exchange instead.
 */
const devicePollsInFlight = new Map<string, Promise<DevicePollOutcome>>();

async function exchangeDeviceCode(
  context: RequestHandlerContext,
  clientId: string,
  deviceCode: string,
): Promise<DevicePollOutcome> {
  const store = CtiRegistrationStore.getInstance();

  // An earlier poll already redeemed the code and completed the registration.
  if (store.getStatus(clientId)?.registrationComplete) {
    return { kind: 'ok', body: { ...CTI_REGISTRATION_COMPLETED_BODY } };
  }

  const pollBody = (await pollCtiToken(clientId, deviceCode)) as Record<
    string,
    unknown
  >;

  if (isSuccessfulUpstreamDevicePoll(pollBody)) {
    const accessToken = pollBody.access_token as string;
    try {
      const wazuhClient = context.core.opensearch.client;
      await postContentManagerSubscription(wazuhClient, accessToken);
    } catch {
      store.clear(clientId);
      return { kind: 'subscriptionFailed' };
    }
    store.setRegistrationComplete(clientId);
    return { kind: 'ok', body: { ...CTI_REGISTRATION_COMPLETED_BODY } };
  }

  const err = typeof pollBody.error === 'string' ? pollBody.error : undefined;
  if (err === 'slow_down') {
    store.applySlowDown(clientId);
  } else if (err === 'authorization_pending') {
    /* keep in-memory registration state */
  } else if (err) {
    // Never drop a registration another request completed meanwhile.
    if (store.getStatus(clientId)?.registrationComplete) {
      return { kind: 'ok', body: { ...CTI_REGISTRATION_COMPLETED_BODY } };
    }
    store.clear(clientId);
  }

  return { kind: 'ok', body: pollBody };
}

function exchangeDeviceCodeOnce(
  context: RequestHandlerContext,
  clientId: string,
  deviceCode: string,
): Promise<DevicePollOutcome> {
  const key = `${clientId}:${deviceCode}`;
  const inFlight = devicePollsInFlight.get(key);
  if (inFlight) {
    return inFlight;
  }
  const poll = exchangeDeviceCode(context, clientId, deviceCode).finally(() =>
    devicePollsInFlight.delete(key),
  );
  devicePollsInFlight.set(key, poll);
  return poll;
}

export const getCtiTokenRoute = (router: IRouter) => {
  router.post(
    {
      path: routes.token,
      validate: {
        /* eslint-disable camelcase -- OAuth fields keep their API names */
        body: schema.object({
          grant_type: schema.maybe(schema.string()),
          device_code: schema.maybe(schema.string()),
        }),
        /* eslint-enable camelcase */
      },
    },
    async (context, request, response) => {
      try {
        const access = await getCtiRegistrationAccess(context);
        if (access !== 'allowed') {
          return ctiRegistrationAccessError(response, access);
        }

        const { grant_type: grantType, device_code: deviceCode } = request.body;

        const hasPoll = Boolean(grantType && deviceCode);
        if ((grantType && !deviceCode) || (!grantType && deviceCode)) {
          return response.badRequest({
            body: {
              message:
                'Both grant_type and device_code are required for token polling.',
            },
          });
        }
        if (hasPoll && grantType !== CTI_OAUTH_DEVICE_GRANT_TYPE) {
          return response.badRequest({
            body: { message: 'Unsupported grant_type for CTI device flow.' },
          });
        }

        const clientId = await resolveCtiOAuthClientId();

        if (hasPoll) {
          const outcome = await exchangeDeviceCodeOnce(
            context,
            clientId,
            deviceCode as string,
          );
          if (outcome.kind === 'subscriptionFailed') {
            return response.customError({
              statusCode: 503,
              body: new Error(
                'Registration could not be completed on this server.',
              ),
            });
          }
          return response.ok({ body: outcome.body });
        }

        const tokenResponse = await getCtiToken(clientId);

        try {
          const parsed = parseDeviceAuthorizationForStore(tokenResponse);
          CtiRegistrationStore.getInstance().setInProgress(clientId, parsed);
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e);
          getWazuhCheckUpdatesServices().logger.warn(
            `CTI registration store not updated: ${msg}`,
          );
        }

        // The browser shows, opens and copies these links: answer with the
        // validated pair, never the console's raw values.
        return response.ok({
          body: {
            ...tokenResponse,
            ...resolveCtiVerificationLinks(tokenResponse ?? {}),
          },
        });
      } catch (error) {
        // Reading the environment identifier asks the indexer
        if (isIndexerError(error)) {
          return indexerErrorResponse(response);
        }

        const finalError =
          error instanceof Error
            ? error
            : typeof error === 'string'
            ? new Error(error)
            : new Error(`Error requesting CTI token`);

        const axiosStatus =
          error &&
          typeof error === 'object' &&
          'response' in error &&
          typeof (error as { response?: { status?: number } }).response
            ?.status === 'number'
            ? (error as { response: { status: number } }).response.status
            : undefined;

        const statusCode =
          error instanceof CtiConfigurationError
            ? 500
            : axiosStatus ??
              (error as { statusCode?: number })?.statusCode ??
              503;

        return response.customError({
          statusCode,
          body: isAxiosError(error)
            ? {
                message: finalError.message,
                attributes: {
                  source: CTI_REGISTRATION_ERROR_SOURCE.ctiConsole,
                },
              }
            : finalError,
        });
      }
    },
  );

  // Cancels a pending device-flow activation so a new one can be started.
  // A completed registration is never cleared here. Only this dashboard stops
  // waiting: the Wazuh Console offers no way to revoke the code, so it stays
  // valid there until it expires, and a new start gets the same code back.
  router.delete(
    {
      path: routes.token,
      validate: {},
    },
    async (context, _request, response) => {
      try {
        const access = await getCtiRegistrationAccess(context);
        if (access !== 'allowed') {
          return ctiRegistrationAccessError(response, access);
        }

        const clientId = await resolveCtiOAuthClientId();
        const store = CtiRegistrationStore.getInstance();
        const rec = store.getStatus(clientId);
        if (rec && !rec.registrationComplete) {
          store.clear(clientId);
        }
        return response.ok({ body: { success: true } });
      } catch (error) {
        return response.customError({
          statusCode: error instanceof CtiConfigurationError ? 500 : 503,
          body:
            error instanceof Error
              ? error
              : new Error('Error cancelling CTI registration'),
        });
      }
    },
  );
};
