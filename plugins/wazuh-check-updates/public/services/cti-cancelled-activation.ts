import { i18n } from '@osd/i18n';
import { getCore } from '../plugin-services';
import { ctiFlowState } from './cti-flow-state';
import { formatCtiTime } from './cti-timestamp';

/**
 * A pending activation the dashboard stopped waiting for. Cancelling only stops this
 * dashboard: the Wazuh Console offers no way to revoke the user code, so it stays valid
 * there until it expires. Confirming it there still registers the deployment in the
 * Wazuh Console, and a new registration started here before it expires gets the same
 * code back and completes at once.
 */
export interface CancelledCtiActivation {
  userCode: string;
  /** When the user code expires (epoch ms), or `null` when unknown. */
  expiresAtMs: number | null;
}

const STORAGE_KEY = 'wazuhCheckUpdates.ctiCancelledActivation';
const CANCELLED_TOAST_LIFE_MS = 30000;

/** The activation pending now, to report once it is cancelled. */
export function getPendingCtiActivation(): CancelledCtiActivation | null {
  const userCode = ctiFlowState.getDeviceAuthLinks()?.user_code;
  if (!userCode) {
    return null;
  }
  return { userCode, expiresAtMs: ctiFlowState.getDeviceAuthExpiresAtMs() };
}

/**
 * Keeps the activation a page unload cancels, so the next page load can report it: the
 * browser's "Leave site?" prompt cannot carry any text of its own.
 */
export function rememberCtiActivationCancelledOnUnload(
  activation: CancelledCtiActivation | null,
): void {
  if (!activation) {
    return;
  }
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(activation));
  } catch {
    // Storage unavailable: the next page load just cannot report the cancel.
  }
}

/** The activation the last page unload cancelled, once: reading it forgets it. */
export function takeCtiActivationCancelledOnUnload(): CancelledCtiActivation | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    window.sessionStorage.removeItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<CancelledCtiActivation>;
    if (typeof parsed.userCode !== 'string' || parsed.userCode.length === 0) {
      return null;
    }
    const expiresAtMs =
      typeof parsed.expiresAtMs === 'number' ? parsed.expiresAtMs : null;
    // Nothing left to say about a code that already expired.
    if (expiresAtMs !== null && expiresAtMs <= Date.now()) {
      return null;
    }
    return { userCode: parsed.userCode, expiresAtMs };
  } catch {
    return null;
  }
}

/** What happens to the user code of a cancelled activation, in one sentence or two. */
export function describeCancelledCtiActivation({
  userCode,
  expiresAtMs,
}: CancelledCtiActivation): string {
  return expiresAtMs === null
    ? i18n.translate(
        'wazuhCheckUpdates.ctiRegistration.cancelledToast.textNoTime',
        {
          defaultMessage:
            'The user code {userCode} stays valid in the Wazuh Console until it expires. If it is confirmed there, the Wazuh Console registers this deployment anyway: click Register before the code expires to complete the registration here with the same code.',
          values: { userCode },
        },
      )
    : i18n.translate('wazuhCheckUpdates.ctiRegistration.cancelledToast.text', {
        defaultMessage:
          'The user code {userCode} stays valid in the Wazuh Console until {time}. If it is confirmed there, the Wazuh Console registers this deployment anyway: click Register before {time} to complete the registration here with the same code.',
        values: { userCode, time: formatCtiTime(expiresAtMs) },
      });
}

/** Tells the user the activation was cancelled and what happens to its user code. */
export function notifyCtiActivationCancelled(
  activation: CancelledCtiActivation | null,
  { onPageLeave = false }: { onPageLeave?: boolean } = {},
): void {
  if (!activation) {
    return;
  }
  getCore().notifications.toasts.addInfo({
    title: onPageLeave
      ? i18n.translate(
          'wazuhCheckUpdates.ctiRegistration.cancelledToast.titleOnPageLeave',
          {
            defaultMessage:
              'The registration was cancelled when you left the page',
          },
        )
      : i18n.translate(
          'wazuhCheckUpdates.ctiRegistration.cancelledToast.title',
          {
            defaultMessage: 'Registration cancelled',
          },
        ),
    text: describeCancelledCtiActivation(activation),
    // Long enough to read it and note the time the code stays valid until.
    toastLifeTimeMs: CANCELLED_TOAST_LIFE_MS,
    'data-test-subj': 'ctiRegistrationCancelledToast',
  });
}
