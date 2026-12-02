import { useCallback, useEffect, useState } from 'react';
import { useCtiStatus } from './useCtiStatus';
import { ctiFlowState } from '../../../services/cti-flow-state';
import {
  cancelCtiRegistration,
  cancelCtiRegistrationOnUnload,
} from '../../../services/cti-registration-status';
import { getCtiRegistrationStatusPollIntervalSec } from '../../../plugin-services';
import { sessionExpiry } from '../../../services/session-expiry';

/**
 * Registration status plus the state of the registration modal. Closing the
 * modal during a pending activation cancels it, whichever close path is used
 * (button, X, overlay or Escape). Reloading or closing the tab asks for
 * confirmation first and cancels it too.
 */
export interface UseCtiRegistrationModalOptions {
  /** See `UseCtiStatusOptions.refreshOnFocus`. */
  refreshOnFocus?: boolean;
}

export const useCtiRegistrationModal = (
  initiallyOpen = false,
  { refreshOnFocus = false }: UseCtiRegistrationModalOptions = {},
) => {
  const [isModalOpen, setIsModalOpen] = useState(initiallyOpen);
  const [deviceFlowNonce, setDeviceFlowNonce] = useState(0);
  const { statusCTI, loading, deviceFlowActive, refetchStatus } = useCtiStatus(
    deviceFlowNonce,
    getCtiRegistrationStatusPollIntervalSec(),
    { refreshOnFocus },
  );

  const cancelPendingActivation = useCallback(async () => {
    try {
      await cancelCtiRegistration();
    } catch {
      // The refetch below rehydrates whatever state the server still holds.
    }
    ctiFlowState.reset();
    // Re-run the polling effect so its pending timeout is cleared.
    setDeviceFlowNonce(n => n + 1);
    await refetchStatus();
  }, [refetchStatus]);

  const activationInProgress =
    isModalOpen && deviceFlowActive && !ctiFlowState.isRegistered();

  useEffect(() => {
    if (!activationInProgress) {
      return undefined;
    }
    // Browsers show their own generic message; any custom text is ignored.
    // An expired session unloads the page to send the user to the login page:
    // that is not the user leaving, so it isn't blocked.
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      if (sessionExpiry.isExpired()) {
        return;
      }
      event.preventDefault();
      event.returnValue = '';
    };
    // Fires only once the user confirmed leaving, so the activation is dropped.
    // With an expired session the cancel request would be rejected, so the
    // activation stays pending on the server until its code expires.
    const cancelOnPageHide = () => {
      if (!sessionExpiry.isExpired()) {
        cancelCtiRegistrationOnUnload();
      }
    };
    // A page restored from the back/forward cache already sent the cancel.
    const resetOnPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        setIsModalOpen(false);
        void cancelPendingActivation();
      }
    };
    window.addEventListener('beforeunload', warnBeforeUnload);
    window.addEventListener('pagehide', cancelOnPageHide);
    window.addEventListener('pageshow', resetOnPageShow);
    return () => {
      window.removeEventListener('beforeunload', warnBeforeUnload);
      window.removeEventListener('pagehide', cancelOnPageHide);
      window.removeEventListener('pageshow', resetOnPageShow);
    };
  }, [activationInProgress, cancelPendingActivation]);

  const openModal = useCallback(() => setIsModalOpen(true), []);

  const toggleModal = useCallback(() => {
    if (activationInProgress) {
      void cancelPendingActivation();
    }
    setIsModalOpen(open => !open);
  }, [activationInProgress, cancelPendingActivation]);

  const onDeviceFlowStarted = useCallback(
    () => setDeviceFlowNonce(n => n + 1),
    [],
  );

  return {
    statusCTI,
    loading,
    deviceFlowActive,
    refetchStatus,
    isModalOpen,
    openModal,
    toggleModal,
    onDeviceFlowStarted,
  };
};
