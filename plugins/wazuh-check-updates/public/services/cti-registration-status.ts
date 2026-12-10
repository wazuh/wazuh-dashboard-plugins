import { i18n } from '@osd/i18n';
import {
  CTI_OAUTH_DEVICE_GRANT_TYPE,
  CTI_REGISTRATION_COMPLETED_BODY,
  CTI_REGISTRATION_SUCCESS_STATUS_MESSAGE,
  routes,
  statusCodes,
} from '../../common/constants';
import { getHttpErrorMessage } from '../../common/http-error';
import type { CtiRegistrationStatusApiBody } from '../../common/cti-registration-status-api';
import type { CtiDeviceAuthorization } from '../shared-components/cti-registration/types';
import { resolveCtiVerificationLinks } from '../../common/cti-verification-links';
import { ctiFlowState } from './cti-flow-state';
import { getCore } from '../plugin-services';

function formatOAuthErrorMessage(
  error: string,
  errorDescription: string | undefined,
): string {
  if (errorDescription && errorDescription.length > 0) {
    return `${error}: ${errorDescription}`;
  }
  return error;
}

function buildDeviceAuthLinksFromStatusBody(
  body: CtiRegistrationStatusApiBody,
): CtiDeviceAuthorization | null {
  const userCode = body.user_code ?? '';
  const links = resolveCtiVerificationLinks(body);

  if (!userCode && !links.verification_uri) {
    return null;
  }

  return { user_code: userCode, ...links };
}

/**
 * Clears the registration stored in the indexer. The Wazuh Console still lists the
 * environment as registered.
 */
export async function clearCtiRegistration(): Promise<void> {
  await getCore().http.delete(routes.ctiRegistration);
}

/** Cancels the pending device-flow activation on the server. */
export async function cancelCtiRegistration(): Promise<void> {
  await getCore().http.delete(routes.token);
}

/**
 * Cancels the pending activation while the page unloads (reload or tab close).
 * `keepalive` lets the request outlive the page, which `core.http` can't do.
 */
export function cancelCtiRegistrationOnUnload(): void {
  void fetch(getCore().http.basePath.prepend(routes.token), {
    method: 'DELETE',
    keepalive: true,
    credentials: 'same-origin',
    headers: { 'osd-xsrf': 'true' },
  }).catch(() => {
    // Nothing to recover: the page is going away.
  });
}

function applyStatusBody(body: CtiRegistrationStatusApiBody): void {
  // First, so subscribers notified by the changes below already read this subscription.
  ctiFlowState.setSubscription(body.subscription ?? null);

  if (body.registrationComplete) {
    // The server already decided this registration is still valid (it only
    // clears a completed registration when the Wazuh Console confirms it's
    // unregistered, not on an unknown/502 subscription read), so trust it
    // without re-requiring `is_registered` here too.
    ctiFlowState.setRegistrationComplete(true);
    return;
  }

  if (Boolean(body.subscription?.message?.is_registered)) {
    ctiFlowState.setRegistrationComplete(false);
    ctiFlowState.setDeviceCode(null);
    return;
  }

  if (body.inProgress && body.device_code) {
    ctiFlowState.setRegistrationComplete(false);
    ctiFlowState.setDeviceCode(body.device_code);
    if (typeof body.poll_interval_sec === 'number') {
      ctiFlowState.setPollIntervalSec(body.poll_interval_sec);
    }
    if (
      typeof body.expires_in_remaining_sec === 'number' &&
      body.expires_in_remaining_sec > 0
    ) {
      ctiFlowState.setDeviceAuthExpiry(body.expires_in_remaining_sec);
    }
    if (typeof body.pending_for_sec === 'number') {
      ctiFlowState.setDeviceAuthPendingFor(body.pending_for_sec);
    }
    const links = buildDeviceAuthLinksFromStatusBody(body);
    ctiFlowState.setDeviceAuthLinks(links);
    return;
  }

  if (ctiFlowState.getDeviceCode() || ctiFlowState.isRegistrationComplete()) {
    ctiFlowState.reset();
    // The page compares each subscription read with the previous one: keep this one.
    ctiFlowState.setSubscription(body.subscription ?? null);
  }
}

export interface CtiStatusRequestOptions {
  /**
   * The read is sent by a timer, not by the user. It is flagged as a system
   * request so the security plugin doesn't extend the session with it, and an
   * unattended tab still signs out after the session's inactivity timeout.
   */
  asSystemRequest?: boolean;
}

export async function hydrateCtiFlowFromServer({
  asSystemRequest = false,
}: CtiStatusRequestOptions = {}): Promise<CtiRegistrationStatusApiBody> {
  const body = await getCore().http.get<CtiRegistrationStatusApiBody>(
    routes.ctiRegistrationStatus,
    { asSystemRequest },
  );

  applyStatusBody(body);
  // After `applyStatusBody`, whose reset would drop it: the card shows the environment
  // ID in every state.
  ctiFlowState.setEnvironmentUid(body.environment_uid);
  return body;
}

type CtiRegistrationStatusResult = { statusCode: number; message: string };

async function requestCtiRegistrationStatus(
  options: CtiStatusRequestOptions,
): Promise<CtiRegistrationStatusResult> {
  // Read before the status read, which drops a code the server found expired.
  const hadPendingCode = Boolean(ctiFlowState.getDeviceCode());
  const body = await hydrateCtiFlowFromServer(options);

  try {
    if (ctiFlowState.isRegistered()) {
      return {
        statusCode: statusCodes.SUCCESS,
        message: CTI_REGISTRATION_SUCCESS_STATUS_MESSAGE,
      };
    }

    if (ctiFlowState.isRegistrationComplete()) {
      return {
        statusCode: statusCodes.SUCCESS,
        message: CTI_REGISTRATION_SUCCESS_STATUS_MESSAGE,
      };
    }

    // The code this page was waiting for expired unconfirmed: report it instead of
    // going back to "not registered" with no message.
    if (hadPendingCode && body.codeExpired) {
      return {
        statusCode: statusCodes.REGISTRATION_FAILED,
        message: 'expired_token',
      };
    }

    const deviceCode = ctiFlowState.getDeviceCode();
    if (!deviceCode) {
      return { statusCode: statusCodes.NOT_FOUND, message: '' };
    }

    if (ctiFlowState.isDeviceAuthExpired()) {
      ctiFlowState.reset();
      return {
        statusCode: statusCodes.REGISTRATION_FAILED,
        message: 'expired_token',
      };
    }

    const res = (await getCore().http.post<Record<string, unknown>>(
      routes.token,
      {
        body: JSON.stringify({
          grant_type: CTI_OAUTH_DEVICE_GRANT_TYPE,
          device_code: deviceCode,
        }),
        asSystemRequest: options.asSystemRequest,
      },
    )) as Record<string, unknown>;

    if (
      typeof res === 'object' &&
      res !== null &&
      'success' in res &&
      (res as { success: unknown }).success ===
        CTI_REGISTRATION_COMPLETED_BODY.success
    ) {
      ctiFlowState.setRegistrationComplete(true);
      await hydrateCtiFlowFromServer(options);
      return {
        statusCode: statusCodes.SUCCESS,
        message: CTI_REGISTRATION_SUCCESS_STATUS_MESSAGE,
      };
    }

    if (typeof res.error === 'string') {
      const err = res.error;
      const errDesc =
        typeof res.error_description === 'string'
          ? res.error_description
          : undefined;

      if (err === 'slow_down') {
        ctiFlowState.applySlowDown();
        return {
          statusCode: statusCodes.NOT_FOUND,
          message: formatOAuthErrorMessage(err, errDesc),
        };
      }

      if (err === 'authorization_pending') {
        return {
          statusCode: statusCodes.NOT_FOUND,
          message: formatOAuthErrorMessage(err, errDesc),
        };
      }

      ctiFlowState.reset();
      return {
        statusCode: statusCodes.REGISTRATION_FAILED,
        message: formatOAuthErrorMessage(err, errDesc),
      };
    }

    return { statusCode: statusCodes.NOT_FOUND, message: '' };
  } catch (error: unknown) {
    console.error('Error fetching CTI registration status:', error);
    const e = error as {
      body?: { statusCode?: number };
      statusCode?: number;
    };
    const statusCode =
      e.statusCode ?? e.body?.statusCode ?? statusCodes.NOT_FOUND;
    const message =
      getHttpErrorMessage(error) ??
      i18n.translate('wazuhCheckUpdates.ctiRegistration.statusRequestFailed', {
        defaultMessage: 'Registration status request failed',
      });
    throw { statusCode, message };
  }
}

let statusRequestInFlight: Promise<CtiRegistrationStatusResult> | null = null;

/**
 * Reads the registration status, polling the device code while an activation
 * is pending. Concurrent callers (the polling timer and the tab-visibility
 * refresh) share one request: the Wazuh Console redeems a device code once, and
 * a duplicate poll would get `not_found` and report a false failure.
 */
export function fetchCtiRegistrationStatus(
  options: CtiStatusRequestOptions = {},
): Promise<CtiRegistrationStatusResult> {
  if (!statusRequestInFlight) {
    statusRequestInFlight = requestCtiRegistrationStatus(options).finally(
      () => {
        statusRequestInFlight = null;
      },
    );
  }
  return statusRequestInFlight;
}
