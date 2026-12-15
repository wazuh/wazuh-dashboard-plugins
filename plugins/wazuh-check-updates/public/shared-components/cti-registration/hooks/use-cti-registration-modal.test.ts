import { act, renderHook, waitFor } from '@testing-library/react';
import { useCtiRegistrationModal } from './use-cti-registration-modal';
import { useCtiStatus } from './useCtiStatus';
import { ctiFlowState } from '../../../services/cti-flow-state';
import {
  cancelCtiRegistration,
  cancelCtiRegistrationOnUnload,
} from '../../../services/cti-registration-status';
import { statusCodes } from '../../../../common/constants';
import { sessionExpiry } from '../../../services/session-expiry';
import {
  getPendingCtiActivation,
  notifyCtiActivationCancelled,
  rememberCtiActivationCancelledOnUnload,
  takeCtiActivationCancelledOnUnload,
} from '../../../services/cti-cancelled-activation';

jest.mock('./useCtiStatus', () => ({
  useCtiStatus: jest.fn(),
}));

jest.mock('../../../services/cti-registration-status', () => ({
  cancelCtiRegistration: jest.fn(),
  cancelCtiRegistrationOnUnload: jest.fn(),
}));

jest.mock('../../../plugin-services', () => ({
  getCtiRegistrationStatusPollIntervalSec: () => 30,
}));

jest.mock('../../../services/cti-cancelled-activation', () => ({
  getPendingCtiActivation: jest.fn(),
  notifyCtiActivationCancelled: jest.fn(),
  rememberCtiActivationCancelledOnUnload: jest.fn(),
  takeCtiActivationCancelledOnUnload: jest.fn(),
}));

const mockUseCtiStatus = useCtiStatus as jest.Mock;
const mockCancel = cancelCtiRegistration as jest.Mock;
const mockCancelOnUnload = cancelCtiRegistrationOnUnload as jest.Mock;
const mockRefetch = jest.fn();
const mockGetPending = getPendingCtiActivation as jest.Mock;
const mockNotify = notifyCtiActivationCancelled as jest.Mock;
const mockRemember = rememberCtiActivationCancelledOnUnload as jest.Mock;
const mockTake = takeCtiActivationCancelledOnUnload as jest.Mock;
const pendingActivation = { userCode: 'ABC123', expiresAtMs: 1_000_000 };

const dispatchBeforeUnload = () => {
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return event;
};

const mockStatus = (deviceFlowActive: boolean) =>
  mockUseCtiStatus.mockReturnValue({
    statusCTI: { status: statusCodes.NOT_FOUND, message: '' },
    loading: false,
    deviceFlowActive,
    refetchStatus: mockRefetch,
  });

describe('useCtiRegistrationModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    ctiFlowState.reset();
    sessionExpiry.reset();
    mockCancel.mockResolvedValue(undefined);
    mockRefetch.mockResolvedValue(undefined);
    mockGetPending.mockReturnValue(pendingActivation);
    mockTake.mockReturnValue(null);
  });

  test('starts closed unless asked to open', () => {
    mockStatus(false);

    expect(
      renderHook(() => useCtiRegistrationModal()).result.current.isModalOpen,
    ).toBe(false);
    expect(
      renderHook(() => useCtiRegistrationModal(true)).result.current
        .isModalOpen,
    ).toBe(true);
  });

  test('opens and closes without cancelling when no activation is pending', () => {
    mockStatus(false);
    const { result } = renderHook(() => useCtiRegistrationModal());

    act(() => result.current.openModal());
    expect(result.current.isModalOpen).toBe(true);

    act(() => result.current.toggleModal());
    expect(result.current.isModalOpen).toBe(false);
    expect(mockCancel).not.toHaveBeenCalled();
  });

  test('cancels a pending activation when the modal closes', async () => {
    mockStatus(true);
    const { result } = renderHook(() => useCtiRegistrationModal(true));

    act(() => result.current.toggleModal());

    expect(result.current.isModalOpen).toBe(false);
    await waitFor(() => expect(mockRefetch).toHaveBeenCalled());
    expect(mockCancel).toHaveBeenCalledTimes(1);
    // The user is told the code stays valid in the Wazuh Console.
    expect(mockNotify).toHaveBeenCalledWith(pendingActivation);
  });

  test('does not report a cancel when no activation is pending', () => {
    mockStatus(false);
    const { result } = renderHook(() => useCtiRegistrationModal(true));

    act(() => result.current.toggleModal());

    expect(mockNotify).not.toHaveBeenCalledWith(pendingActivation);
  });

  test('reports on load the activation the last page unload cancelled', () => {
    mockStatus(false);
    mockTake.mockReturnValue(pendingActivation);

    renderHook(() => useCtiRegistrationModal());

    expect(mockNotify).toHaveBeenCalledWith(pendingActivation, {
      onPageLeave: true,
    });
  });

  test('restarts status polling when the device flow starts', () => {
    mockStatus(false);
    const { result } = renderHook(() => useCtiRegistrationModal());

    act(() => result.current.onDeviceFlowStarted());

    expect(mockUseCtiStatus).toHaveBeenLastCalledWith(1, 30, {
      refreshOnFocus: false,
    });
  });

  test('passes the refresh on focus option to the status polling', () => {
    mockStatus(false);
    renderHook(() => useCtiRegistrationModal(false, { refreshOnFocus: true }));

    expect(mockUseCtiStatus).toHaveBeenLastCalledWith(0, 30, {
      refreshOnFocus: true,
    });
  });

  test('asks for confirmation before unloading while an activation is pending', () => {
    mockStatus(true);
    renderHook(() => useCtiRegistrationModal(true));

    expect(dispatchBeforeUnload().defaultPrevented).toBe(true);
  });

  test('does not ask for confirmation when the modal is closed or nothing is pending', () => {
    mockStatus(true);
    const closed = renderHook(() => useCtiRegistrationModal());
    expect(dispatchBeforeUnload().defaultPrevented).toBe(false);
    closed.unmount();

    mockStatus(false);
    renderHook(() => useCtiRegistrationModal(true));
    expect(dispatchBeforeUnload().defaultPrevented).toBe(false);
  });

  test('cancels the pending activation when the page is left', () => {
    mockStatus(true);
    renderHook(() => useCtiRegistrationModal(true));

    window.dispatchEvent(new Event('pagehide'));

    expect(mockCancelOnUnload).toHaveBeenCalledTimes(1);
    // Kept so the next page load can tell what happened to the code.
    expect(mockRemember).toHaveBeenCalledWith(pendingActivation);
  });

  test('stops guarding the unload once the modal closes', async () => {
    mockStatus(true);
    const { result } = renderHook(() => useCtiRegistrationModal(true));

    act(() => result.current.toggleModal());
    await waitFor(() => expect(mockRefetch).toHaveBeenCalled());

    expect(dispatchBeforeUnload().defaultPrevented).toBe(false);
    window.dispatchEvent(new Event('pagehide'));
    expect(mockCancelOnUnload).not.toHaveBeenCalled();
  });
  test('lets the page unload without asking once the session expired', () => {
    mockStatus(true);
    renderHook(() => useCtiRegistrationModal(true));

    sessionExpiry.markExpired();

    expect(dispatchBeforeUnload().defaultPrevented).toBe(false);
    // The cancel request would be rejected with an expired session.
    window.dispatchEvent(new Event('pagehide'));
    expect(mockCancelOnUnload).not.toHaveBeenCalled();
    expect(mockRemember).not.toHaveBeenCalled();
  });
});
