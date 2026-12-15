jest.mock('../../../plugin-services', () => ({
  getCore: jest.fn(),
}));

import React from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import '@testing-library/jest-dom';
import { getCore } from '../../../plugin-services';
import { ctiFlowState } from '../../../services/cti-flow-state';
import { ctiUpsellBarVisible$ } from '../../../services/cti-upsell-bar-state';
import { routes } from '../../../../common/constants';
import { CtiRegisterNotification } from './cti-register-notification';

jest.mock('@osd/i18n', () => ({
  i18n: {
    translate: (_id: string, opts: { defaultMessage?: string }) =>
      opts.defaultMessage ?? '',
  },
  __esModule: true,
}));

jest.mock('@osd/i18n/react', () => ({
  I18nProvider: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  FormattedMessage: ({ defaultMessage }: { defaultMessage?: string }) => (
    <span>{defaultMessage ?? ''}</span>
  ),
  __esModule: true,
}));

const mockHttpGet = jest.fn();
const mockHttpPatch = jest.fn();
const mockNavigateToApp = jest.fn();

const NOT_REGISTERED_STATUS = {
  registrationComplete: false,
  inProgress: false,
  subscription: {
    message: { plan: { name: '', is_public: true }, is_registered: false },
    status: 200,
  },
};

const mockResponses = (ctiStatus: object, userPreferences: object = {}) => {
  mockHttpGet.mockImplementation((path: string) =>
    Promise.resolve(
      path === routes.userPreferences ? userPreferences : ctiStatus,
    ),
  );
};

describe('CtiRegisterNotification', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    ctiFlowState.reset();
    mockHttpPatch.mockResolvedValue({});

    (getCore as jest.Mock).mockReturnValue({
      http: { get: mockHttpGet, patch: mockHttpPatch },
      application: { navigateToApp: mockNavigateToApp },
    });
  });

  test('does not show the upsell bar when the subscription status is unknown (502) but registration is complete', async () => {
    mockResponses({
      registrationComplete: true,
      inProgress: false,
      subscription: { message: null, status: 502 },
    });

    render(<CtiRegisterNotification />);

    await waitFor(() => {
      expect(mockHttpGet).toHaveBeenCalledWith(routes.ctiRegistrationStatus, {
        asSystemRequest: false,
      });
    });

    await waitFor(() => {
      expect(ctiFlowState.isRegistrationComplete()).toBe(true);
    });

    expect(screen.queryByText('Register deployment')).not.toBeInTheDocument();
    expect(ctiUpsellBarVisible$.getValue()).toBe(false);
  });

  test('shows the upsell bar when CM confirms the instance is not registered', async () => {
    mockResponses(NOT_REGISTERED_STATUS);

    render(<CtiRegisterNotification />);

    expect(await screen.findByText('Register deployment')).toBeInTheDocument();
    expect(
      screen.getByText(
        /The Open Feed is included with every installation. The Professional Feed provides early access to fresh IOCs, rules, decoders, and CVEs./,
      ),
    ).toBeInTheDocument();
  });

  test('opens the CTI feed app on its registration modal from Register deployment', async () => {
    mockResponses(NOT_REGISTERED_STATUS);

    render(<CtiRegisterNotification />);
    fireEvent.click(await screen.findByText('Register deployment'));

    expect(mockNavigateToApp).toHaveBeenCalledWith('cti-feed', {
      state: { openRegistration: true },
    });
  });

  test('names the bar landmark and keeps it sticky in the app wrapper', async () => {
    mockResponses(NOT_REGISTERED_STATUS);
    const appWrapper = document.createElement('div');
    appWrapper.id = 'app-wrapper';
    document.body.appendChild(appWrapper);

    render(<CtiRegisterNotification />);

    const bar = await screen.findByRole('region', {
      name: 'Wazuh Cyber Threat Intelligence registration',
    });
    expect(bar).toHaveClass('euiBottomBar--sticky');
    expect(appWrapper).toContainElement(bar);
    expect(document.body.style.paddingBottom).toBe('');
    appWrapper.remove();
  });

  test('keeps the bar out of PDF reports', async () => {
    mockResponses(NOT_REGISTERED_STATUS);

    render(<CtiRegisterNotification />);

    const bar = await screen.findByRole('region', {
      name: 'Wazuh Cyber Threat Intelligence registration',
    });
    expect(bar).toHaveClass('hide-for-sharing');
  });

  test('does not show the upsell bar when the user dismissed it before', async () => {
    mockResponses(NOT_REGISTERED_STATUS, { hide_cti_upsell: true });

    render(<CtiRegisterNotification />);

    await waitFor(() => {
      expect(mockHttpGet).toHaveBeenCalledWith(routes.userPreferences);
    });
    await waitFor(() => {
      expect(mockHttpGet).toHaveBeenCalledWith(routes.ctiRegistrationStatus, {
        asSystemRequest: false,
      });
    });

    expect(screen.queryByText('Register deployment')).not.toBeInTheDocument();
  });

  test('stores the dismissal in the user preferences', async () => {
    mockResponses(NOT_REGISTERED_STATUS);

    render(<CtiRegisterNotification />);

    fireEvent.click(await screen.findByText("Don't show again"));

    expect(screen.queryByText('Register deployment')).not.toBeInTheDocument();
    await waitFor(() => {
      expect(mockHttpPatch).toHaveBeenCalledWith(routes.userPreferences, {
        body: JSON.stringify({ hide_cti_upsell: true }),
      });
    });
    await act(() => mockHttpPatch.mock.results[0].value);
  });

  test('holds the bottom bar slot while shown and releases it on dismiss', async () => {
    mockResponses(NOT_REGISTERED_STATUS);

    render(<CtiRegisterNotification />);

    // Held while the status loads, so the updates bar never flashes first.
    expect(ctiUpsellBarVisible$.getValue()).toBe(true);
    fireEvent.click(await screen.findByText("Don't show again"));
    expect(ctiUpsellBarVisible$.getValue()).toBe(false);
    await act(() => mockHttpPatch.mock.results[0].value);
  });

  test('releases the bottom bar slot when the user dismissed it before', async () => {
    mockResponses(NOT_REGISTERED_STATUS, { hide_cti_upsell: true });

    render(<CtiRegisterNotification />);

    // Held while the preferences load, then released for the updates bar.
    expect(ctiUpsellBarVisible$.getValue()).toBe(true);
    await waitFor(() => {
      expect(ctiUpsellBarVisible$.getValue()).toBe(false);
    });
    expect(screen.queryByText('Register deployment')).not.toBeInTheDocument();
  });

  test('releases the bottom bar slot on unmount', async () => {
    mockResponses(NOT_REGISTERED_STATUS);

    const { unmount } = render(<CtiRegisterNotification />);
    await screen.findByText('Register deployment');
    expect(ctiUpsellBarVisible$.getValue()).toBe(true);

    unmount();
    expect(ctiUpsellBarVisible$.getValue()).toBe(false);
  });

  describe('when another CTI control changes the flow', () => {
    beforeEach(() => {
      mockResponses(NOT_REGISTERED_STATUS);
    });

    test('hides while a device flow is in progress and shows again when it ends', async () => {
      render(<CtiRegisterNotification />);
      expect(
        await screen.findByText('Register deployment'),
      ).toBeInTheDocument();

      act(() => ctiFlowState.setDeviceCode('device-code'));
      expect(screen.queryByText('Register deployment')).not.toBeInTheDocument();

      act(() => ctiFlowState.reset());
      expect(screen.getByText('Register deployment')).toBeInTheDocument();
    });

    test('hides while a registration modal is open and shows again when it closes', async () => {
      render(<CtiRegisterNotification />);
      expect(
        await screen.findByText('Register deployment'),
      ).toBeInTheDocument();

      let closeModal = () => {};
      act(() => {
        closeModal = ctiFlowState.openModal();
      });
      expect(screen.queryByText('Register deployment')).not.toBeInTheDocument();

      act(() => closeModal());
      expect(screen.getByText('Register deployment')).toBeInTheDocument();
    });

    test('keeps the bottom bar slot while a registration modal is open', async () => {
      render(<CtiRegisterNotification />);
      await screen.findByText('Register deployment');

      let closeModal = () => {};
      act(() => {
        closeModal = ctiFlowState.openModal();
      });
      const heldWhileOpen = ctiUpsellBarVisible$.getValue();
      act(() => closeModal());
      expect(heldWhileOpen).toBe(true);
    });

    test('hides once registration completes', async () => {
      render(<CtiRegisterNotification />);
      expect(
        await screen.findByText('Register deployment'),
      ).toBeInTheDocument();

      act(() => ctiFlowState.setDeviceCode('device-code'));
      act(() => ctiFlowState.setRegistrationComplete(true));
      expect(screen.queryByText('Register deployment')).not.toBeInTheDocument();
    });
  });
});
