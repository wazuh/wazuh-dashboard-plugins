jest.mock('../../../plugin-services', () => ({
  getCore: jest.fn(),
}));

jest.mock('../../../services/cti-registration-permission', () => ({
  fetchCtiRegistrationPermission: jest.fn(),
}));

import React from 'react';
import {
  render,
  fireEvent,
  act,
  waitFor,
  screen,
  cleanup,
} from '@testing-library/react';
import '@testing-library/jest-dom';
import { getCore } from '../../../plugin-services';
import { ctiFlowState } from '../../../services/cti-flow-state';
import {
  CTI_DEFAULT_DEVICE_CODE_EXPIRES_IN_SEC,
  CTI_DEFAULT_DEVICE_POLL_INTERVAL_SEC,
  CTI_PENDING_HELP_DELAY_SEC,
  statusCodes,
} from '../../../../common/constants';
import { CTI_REGISTRATION_ERROR_SOURCE } from '../../../../common/cti-registration-error';
import { fetchCtiRegistrationPermission } from '../../../services/cti-registration-permission';
import { ModalCti } from './modal-cti';
jest.mock('@osd/i18n', () => ({
  i18n: {
    translate: (_id: string, opts: { defaultMessage?: string }) =>
      opts.defaultMessage ?? '',
  },
  __esModule: true,
}));

jest.mock('@osd/i18n/react', () => ({
  // Puts each value in its {placeholder}, so the tests read the text users see.
  FormattedMessage: ({
    defaultMessage = '',
    values = {},
  }: {
    defaultMessage?: string;
    values?: Record<string, JSX.Element | string>;
  }) => (
    <span>
      {defaultMessage.split(/(\{\w+\})/).map((part, index) => {
        const key = part.slice(1, -1);
        return (
          <span key={index}>
            {/^\{\w+\}$/.test(part) && key in values ? values[key] : part}
          </span>
        );
      })}
    </span>
  ),
  __esModule: true,
}));

const handleModalToggleMock = jest.fn();

const mockHttpPost = jest.fn();
const mockHttpGet = jest.fn();
const mockRefetchStatus = jest.fn().mockResolvedValue(undefined);

const defaultStatusCti = { status: 404, message: '' };

const mockedFetchCtiRegistrationPermission =
  fetchCtiRegistrationPermission as jest.Mock;

const MISSING_PRIVILEGE = 'cluster:admin/content_manager/subscription/create';

describe('ModalCti component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRefetchStatus.mockReset();
    mockRefetchStatus.mockResolvedValue(undefined);
    ctiFlowState.reset();
    ctiFlowState.setSubscription(null);
    mockHttpGet.mockResolvedValue({ data: [] });
    mockedFetchCtiRegistrationPermission.mockResolvedValue({
      accessAllowed: true,
      missingPrivileges: [],
    });
    (getCore as jest.Mock).mockReturnValue({
      http: { post: mockHttpPost, get: mockHttpGet },
    });
    /* eslint-disable camelcase -- OAuth device authorization JSON uses snake_case */
    mockHttpPost.mockResolvedValue({
      device_code: 'mock_device_code_123',
      user_code: 'WZH-999',
      verification_uri: 'https://example.test/platform/environments/register',
      verification_uri_complete:
        'https://example.test/platform/environments/register?user_code=WZH-999',
      interval: CTI_DEFAULT_DEVICE_POLL_INTERVAL_SEC,
      expires_in: CTI_DEFAULT_DEVICE_CODE_EXPIRES_IN_SEC,
    });
    /* eslint-enable camelcase */
    Object.defineProperty(window, 'open', {
      writable: true,
      value: jest.fn(),
    });
    document.execCommand = jest.fn().mockReturnValue(true);
  });

  afterEach(() => {
    cleanup();
  });

  it('marks a registration modal as open while mounted', async () => {
    const { unmount } = render(
      <ModalCti
        handleModalToggle={handleModalToggleMock}
        statusCTI={defaultStatusCti}
        refetchStatus={mockRefetchStatus}
      />,
    );
    await screen.findByText('Register this deployment');
    expect(ctiFlowState.isModalOpen()).toBe(true);

    unmount();
    expect(ctiFlowState.isModalOpen()).toBe(false);
  });

  it('should render correctly', async () => {
    render(
      <ModalCti
        handleModalToggle={handleModalToggleMock}
        statusCTI={defaultStatusCti}
        refetchStatus={mockRefetchStatus}
      />,
    );
    expect(
      await screen.findByText('Register this deployment'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Register deployment' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Registration links the deployment to your Wazuh Console account/,
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Console account is required/),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Learn more' }),
    ).not.toBeInTheDocument();
  });

  it('renders the Consumers accordion in the success view', async () => {
    render(
      <ModalCti
        handleModalToggle={handleModalToggleMock}
        statusCTI={{ status: statusCodes.SUCCESS, message: '' }}
        refetchStatus={mockRefetchStatus}
      />,
    );

    expect(
      await screen.findByRole('button', { name: 'Content' }),
    ).toBeInTheDocument();
  });

  it('closes on Escape on the success screen, even without focus inside the modal', async () => {
    render(
      <ModalCti
        handleModalToggle={handleModalToggleMock}
        statusCTI={{ status: statusCodes.SUCCESS, message: '' }}
        refetchStatus={mockRefetchStatus}
      />,
    );

    await screen.findByText('This deployment is registered');

    act(() => {
      fireEvent.keyDown(document, { key: 'Escape' });
    });
    expect(handleModalToggleMock).toHaveBeenCalled();
  });

  it('shows the CTI unreachable call-out when registered but the subscription status is unknown (502)', async () => {
    ctiFlowState.setSubscription({ message: null, status: 502 });

    render(
      <ModalCti
        handleModalToggle={handleModalToggleMock}
        statusCTI={{ status: statusCodes.SUCCESS, message: '' }}
        refetchStatus={mockRefetchStatus}
      />,
    );

    expect(
      await screen.findByText('CTI temporarily unreachable'),
    ).toBeInTheDocument();
  });

  it('names the registered deployment and its feed on the success screen', async () => {
    ctiFlowState.setSubscription({
      message: {
        plan: { name: 'Open', is_public: true },
        is_registered: true,
        environment: { name: 'prod-cluster' },
      },
      status: 200,
    });

    render(
      <ModalCti
        handleModalToggle={handleModalToggleMock}
        statusCTI={{ status: statusCodes.SUCCESS, message: '' }}
        refetchStatus={mockRefetchStatus}
      />,
    );

    await screen.findByText(/is linked to your Wazuh Console account/);
    expect(
      document.querySelector(
        '[data-test-subj="ctiRegistrationSuccessContent"]',
      ),
    ).toHaveTextContent(
      'prod-cluster is linked to your Wazuh Console account. You can manage your deployment in the Wazuh Console',
    );
    expect(
      document.querySelector('[data-test-subj="ctiRegistrationPlan"]'),
    ).toHaveTextContent('Open Feed');
  });

  it('falls back to this deployment when the Wazuh Console sends no name', async () => {
    ctiFlowState.setSubscription({
      message: { plan: { name: 'Open', is_public: true }, is_registered: true },
      status: 200,
    });

    render(
      <ModalCti
        handleModalToggle={handleModalToggleMock}
        statusCTI={{ status: statusCodes.SUCCESS, message: '' }}
        refetchStatus={mockRefetchStatus}
      />,
    );

    await screen.findByText(/is linked to your Wazuh Console account/);
    expect(
      document.querySelector(
        '[data-test-subj="ctiRegistrationSuccessContent"]',
      ),
    ).toHaveTextContent(
      'This deployment is linked to your Wazuh Console account.',
    );
  });

  it('does not show the CTI unreachable call-out when the subscription confirms the plan', async () => {
    /* eslint-disable camelcase -- CTI subscription fields use snake_case */
    ctiFlowState.setSubscription({
      message: {
        plan: { name: 'basic', is_public: true },
        is_registered: true,
      },
      status: 200,
    });
    /* eslint-enable camelcase */

    render(
      <ModalCti
        handleModalToggle={handleModalToggleMock}
        statusCTI={{ status: statusCodes.SUCCESS, message: '' }}
        refetchStatus={mockRefetchStatus}
      />,
    );

    await screen.findByRole('button', { name: 'Content' });
    expect(
      screen.queryByText('CTI temporarily unreachable'),
    ).not.toBeInTheDocument();
  });

  it('reopens to in-progress links when refetch restores server snapshot', async () => {
    mockRefetchStatus.mockImplementation(() => {
      ctiFlowState.setRegistrationComplete(false);
      ctiFlowState.setDeviceCode('dc-restored');
      /* eslint-disable camelcase -- OAuth device authorization JSON uses snake_case */
      ctiFlowState.setDeviceAuthLinks({
        user_code: 'WZH-REST',
        verification_uri: 'https://example.test/act',
        verification_uri_complete:
          'https://example.test/act?user_code=WZH-REST',
      });
      /* eslint-enable camelcase */
      return Promise.resolve();
    });

    const { queryByText } = render(
      <ModalCti
        handleModalToggle={handleModalToggleMock}
        statusCTI={defaultStatusCti}
        refetchStatus={mockRefetchStatus}
      />,
    );

    await waitFor(() => {
      expect(
        screen.getByText('Complete registration in the Wazuh Console'),
      ).toBeInTheDocument();
      expect(
        document.querySelector('[data-test-subj="ctiModalDeviceFlowSubtitle"]'),
      ).toBeInTheDocument();
      expect(
        document.querySelector('[data-test-subj="ctiDeviceUserCode"]'),
      ).toHaveTextContent('WZH-REST');
    });
    expect(
      queryByText('Complete registration in the Wazuh Console'),
    ).toBeInTheDocument();
    // Closing cancels the pending activation, so the footer says so.
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Close' }),
    ).not.toBeInTheDocument();
  });

  it('should handle button click, show activation URL, and open verification URI', async () => {
    render(
      <ModalCti
        handleModalToggle={handleModalToggleMock}
        statusCTI={defaultStatusCti}
        refetchStatus={mockRefetchStatus}
      />,
    );
    const button = await screen.findByRole('button', {
      name: 'Register deployment',
    });
    act(() => {
      fireEvent.click(button);
    });

    await waitFor(() => {
      expect(mockHttpPost).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          body: JSON.stringify({}),
        }),
      );
      expect(ctiFlowState.getDeviceCode()).toBe('mock_device_code_123');
      expect(
        document.querySelector('[data-test-subj="ctiDeviceVerificationLink"]'),
      ).toHaveAttribute(
        'href',
        'https://example.test/platform/environments/register?user_code=WZH-999',
      );
    });
    expect(screen.getByText('WZH-999')).toBeInTheDocument();
    const copyUserCodeButton = document.querySelector(
      '[data-test-subj="ctiCopyUserCode"]',
    ) as HTMLElement;
    expect(copyUserCodeButton).toBeInTheDocument();

    let copiedText = '';
    (document.execCommand as jest.Mock).mockImplementation(() => {
      copiedText = window.getSelection()?.toString() ?? '';
      return true;
    });
    act(() => {
      fireEvent.click(copyUserCodeButton);
    });
    expect(document.execCommand).toHaveBeenCalledWith('copy');
    expect(copiedText).toBe('WZH-999');

    expect(window.open).toHaveBeenCalledWith(
      'https://example.test/platform/environments/register?user_code=WZH-999',
      '_blank',
      'noopener,noreferrer',
    );
    expect(ctiFlowState.getDeviceAuthLinks()?.verification_uri_complete).toBe(
      'https://example.test/platform/environments/register?user_code=WZH-999',
    );
  });

  it.each([
    [
      'the CTI Console',
      {
        body: {
          attributes: { source: CTI_REGISTRATION_ERROR_SOURCE.ctiConsole },
        },
      },
      'There was an error connecting to the CTI service. Please try again later.',
    ],
    [
      'the indexer',
      {
        body: { attributes: { source: CTI_REGISTRATION_ERROR_SOURCE.indexer } },
      },
      'The registration could not start because the indexer did not respond. Check its status and try again.',
    ],
    [
      'an unmarked server error',
      {
        body: {
          statusCode: 500,
          message: 'An internal server error occurred.',
        },
      },
      'The registration could not start. The indexer may be overloaded or unreachable. Check its status and try again.',
    ],
  ])('names %s when Register fails', async (_label, error, message) => {
    mockHttpPost.mockRejectedValueOnce(error);
    render(
      <ModalCti
        handleModalToggle={handleModalToggleMock}
        statusCTI={defaultStatusCti}
        refetchStatus={mockRefetchStatus}
      />,
    );
    const button = await screen.findByRole('button', {
      name: 'Register deployment',
    });
    act(() => {
      fireEvent.click(button);
    });

    expect(await screen.findByText(message)).toBeInTheDocument();
  });

  it('shows, opens and copies one address when the answer names two hosts', async () => {
    /* eslint-disable camelcase -- OAuth device authorization JSON uses snake_case */
    mockHttpPost.mockResolvedValue({
      device_code: 'mock_device_code_123',
      user_code: 'WZH-999',
      verification_uri: 'https://example.test/register',
      verification_uri_complete:
        'https://other.test/register?user_code=WZH-999',
    });
    /* eslint-enable camelcase */
    render(
      <ModalCti
        handleModalToggle={handleModalToggleMock}
        statusCTI={defaultStatusCti}
        refetchStatus={mockRefetchStatus}
      />,
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'Register deployment' }),
    );

    const expected = 'https://example.test/register?user_code=WZH-999';
    await waitFor(() => {
      expect(window.open).toHaveBeenCalledWith(
        expected,
        '_blank',
        'noopener,noreferrer',
      );
    });
    const link = document.querySelector(
      '[data-test-subj="ctiDeviceVerificationLink"]',
    );
    expect(link).toHaveAttribute('href', expected);
    expect(link).toHaveTextContent('https://example.test/register');
    expect(ctiFlowState.getDeviceAuthLinks()?.verification_uri_complete).toBe(
      expected,
    );
  });

  it('opens no window when the answer has no https link', async () => {
    /* eslint-disable camelcase -- OAuth device authorization JSON uses snake_case */
    mockHttpPost.mockResolvedValue({
      device_code: 'mock_device_code_123',
      user_code: 'WZH-999',
      verification_uri: 'http://example.test/register',
      verification_uri_complete: 'javascript:alert(1)',
    });
    /* eslint-enable camelcase */
    render(
      <ModalCti
        handleModalToggle={handleModalToggleMock}
        statusCTI={defaultStatusCti}
        refetchStatus={mockRefetchStatus}
      />,
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'Register deployment' }),
    );

    await waitFor(() => {
      expect(ctiFlowState.getDeviceCode()).toBe('mock_device_code_123');
    });
    expect(window.open).not.toHaveBeenCalled();
    expect(screen.getByText('WZH-999')).toBeInTheDocument();
    expect(
      document.querySelector('[data-test-subj="ctiDeviceVerificationLink"]'),
    ).toBeNull();
    expect(
      document.querySelector('[data-test-subj="ctiCopyVerificationUrl"]'),
    ).toBeNull();
  });

  it('closes on Escape after Register is clicked, even without focus inside the modal', async () => {
    render(
      <ModalCti
        handleModalToggle={handleModalToggleMock}
        statusCTI={defaultStatusCti}
        refetchStatus={mockRefetchStatus}
      />,
    );
    const button = await screen.findByRole('button', {
      name: 'Register deployment',
    });
    act(() => {
      fireEvent.click(button);
    });

    await screen.findByText('Complete registration in the Wazuh Console');

    // A pending activation asks for confirmation before cancelling.
    act(() => {
      fireEvent.keyDown(document, { key: 'Escape' });
    });
    expect(handleModalToggleMock).not.toHaveBeenCalled();
    expect(
      document.querySelector('[data-test-subj="ctiCancelConfirmMessage"]'),
    ).toBeInTheDocument();
    // The code stays valid in the Wazuh Console after the cancel.
    expect(
      document.querySelector('[data-test-subj="ctiCancelConfirmCodeValidity"]'),
    ).toHaveTextContent('stays valid in the Wazuh Console until');

    // Escape again backs out of the confirmation.
    act(() => {
      fireEvent.keyDown(document, { key: 'Escape' });
    });
    expect(
      document.querySelector('[data-test-subj="ctiCancelConfirmMessage"]'),
    ).not.toBeInTheDocument();
    expect(handleModalToggleMock).not.toHaveBeenCalled();
  });

  it('asks for confirmation before cancelling a pending activation', async () => {
    render(
      <ModalCti
        handleModalToggle={handleModalToggleMock}
        statusCTI={defaultStatusCti}
        refetchStatus={mockRefetchStatus}
      />,
    );
    const registerButton = await screen.findByRole('button', {
      name: 'Register deployment',
    });
    act(() => {
      fireEvent.click(registerButton);
    });
    await screen.findByText('Complete registration in the Wazuh Console');

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Keep waiting' }));
    expect(handleModalToggleMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'Cancel registration' }),
    );
    expect(handleModalToggleMock).toHaveBeenCalledTimes(1);
  });

  it('starts device flow polling schedule and shows in-progress copy', async () => {
    const onDeviceFlowStarted = jest.fn();
    render(
      <ModalCti
        handleModalToggle={handleModalToggleMock}
        statusCTI={defaultStatusCti}
        refetchStatus={mockRefetchStatus}
        onDeviceFlowStarted={onDeviceFlowStarted}
      />,
    );
    const registerBtn = await screen.findByRole('button', {
      name: 'Register deployment',
    });
    act(() => {
      fireEvent.click(registerBtn);
    });
    await waitFor(() => {
      expect(onDeviceFlowStarted).toHaveBeenCalled();
      expect(ctiFlowState.getPollIntervalSec()).toBe(
        CTI_DEFAULT_DEVICE_POLL_INTERVAL_SEC,
      );
      expect(ctiFlowState.getDeviceAuthLinks()?.user_code).toBe('WZH-999');
      expect(
        document.querySelector('[data-test-subj="ctiRegistrationInProgress"]'),
      ).toBeInTheDocument();
    });
    expect(
      document.querySelector('[data-test-subj="ctiRegistrationPendingHelp"]'),
    ).not.toBeInTheDocument();
  });

  describe('help while the code stays pending', () => {
    const restorePendingFlow = (pendingForSec: number) => {
      mockRefetchStatus.mockImplementation(() => {
        ctiFlowState.setDeviceCode('dc-pending');
        ctiFlowState.setDeviceAuthPendingFor(pendingForSec);
        /* eslint-disable camelcase -- OAuth device authorization fields use snake_case */
        ctiFlowState.setDeviceAuthLinks({
          user_code: 'WZH-OLD',
          verification_uri: 'https://example.test/act',
          verification_uri_complete:
            'https://example.test/act?user_code=WZH-OLD',
        });
        /* eslint-enable camelcase */
        return Promise.resolve();
      });
    };

    const queryHelp = () =>
      document.querySelector('[data-test-subj="ctiRegistrationPendingHelp"]');

    afterEach(() => {
      jest.useRealTimers();
    });

    it('explains what can hold the code up once it has been pending past the delay', async () => {
      jest.useFakeTimers();
      render(
        <ModalCti
          handleModalToggle={handleModalToggleMock}
          statusCTI={defaultStatusCti}
          refetchStatus={mockRefetchStatus}
        />,
      );
      const registerBtn = await screen.findByRole('button', {
        name: 'Register deployment',
      });
      fireEvent.click(registerBtn);
      await waitFor(() => {
        expect(
          document.querySelector(
            '[data-test-subj="ctiRegistrationInProgress"]',
          ),
        ).toBeInTheDocument();
      });

      act(() => {
        jest.advanceTimersByTime((CTI_PENDING_HELP_DELAY_SEC - 1) * 1000);
      });
      expect(queryHelp()).not.toBeInTheDocument();

      act(() => {
        jest.advanceTimersByTime(1000);
      });
      expect(queryHelp()).toHaveTextContent(
        'Still waiting for the Wazuh Console',
      );
      // First where to confirm the code, then the rejection only as an "if".
      expect(
        document.querySelector(
          '[data-test-subj="ctiRegistrationPendingHelpConfirm"]',
        ),
      ).toHaveTextContent('check that the code field shows');
      expect(
        document.querySelector(
          '[data-test-subj="ctiRegistrationPendingHelpDeploymentExists"]',
        ),
      ).toHaveTextContent('If the Wazuh Console showed');
      expect(queryHelp()).not.toHaveTextContent('Environment already exists');
      expect(queryHelp()).toHaveTextContent('CTI Feeds > Deployments');
      expect(queryHelp()).toHaveTextContent(
        'Deleting the deployment also drops the subscription assigned to it.',
      );
    });

    it('shows until when the user code is valid', async () => {
      render(
        <ModalCti
          handleModalToggle={handleModalToggleMock}
          statusCTI={defaultStatusCti}
          refetchStatus={mockRefetchStatus}
        />,
      );
      fireEvent.click(
        await screen.findByRole('button', { name: 'Register deployment' }),
      );

      expect(
        await waitFor(() => {
          const line = document.querySelector(
            '[data-test-subj="ctiRegistrationCodeValidUntil"]',
          );
          expect(line).toBeInTheDocument();
          return line;
        }),
      ).toHaveTextContent('The user code is valid until');
    });

    it('shows the help right away when a restored code is already past the delay', async () => {
      restorePendingFlow(CTI_PENDING_HELP_DELAY_SEC + 30);

      render(
        <ModalCti
          handleModalToggle={handleModalToggleMock}
          statusCTI={defaultStatusCti}
          refetchStatus={mockRefetchStatus}
        />,
      );

      await waitFor(() => {
        expect(queryHelp()).toBeInTheDocument();
      });
    });

    it('names the deployment to delete and asks for the same code again', async () => {
      restorePendingFlow(CTI_PENDING_HELP_DELAY_SEC + 30);
      ctiFlowState.setEnvironmentUid('env-uuid-1');

      render(
        <ModalCti
          handleModalToggle={handleModalToggleMock}
          statusCTI={defaultStatusCti}
          refetchStatus={mockRefetchStatus}
        />,
      );

      await waitFor(() => {
        expect(queryHelp()).toBeInTheDocument();
      });
      expect(
        document.querySelector(
          '[data-test-subj="ctiRegistrationDeploymentId"]',
        ),
      ).toHaveTextContent('env-uuid-1');
      expect(
        screen.getByRole('button', { name: 'Copy deployment ID' }),
      ).toBeInTheDocument();
      expect(queryHelp()).toHaveTextContent(
        'Confirm the same user code again in the Wazuh Console.',
      );
      expect(
        screen.queryByRole('button', { name: /new code/i }),
      ).not.toBeInTheDocument();
    });

    it('asks to delete this deployment when its ID is unknown', async () => {
      restorePendingFlow(CTI_PENDING_HELP_DELAY_SEC + 30);

      render(
        <ModalCti
          handleModalToggle={handleModalToggleMock}
          statusCTI={defaultStatusCti}
          refetchStatus={mockRefetchStatus}
        />,
      );

      await waitFor(() => {
        expect(queryHelp()).toHaveTextContent(
          'In the organization that holds it, go to CTI Feeds > Deployments of the Wazuh Console and delete this deployment.',
        );
      });
      expect(
        screen.queryByRole('button', { name: 'Copy deployment ID' }),
      ).not.toBeInTheDocument();
    });

    it('explains an expired code in the failed state', async () => {
      render(
        <ModalCti
          handleModalToggle={handleModalToggleMock}
          statusCTI={{
            status: statusCodes.REGISTRATION_FAILED,
            message: 'expired_token: The device code has expired',
          }}
          refetchStatus={mockRefetchStatus}
        />,
      );

      expect(
        await screen.findByText('Registration could not be completed'),
      ).toBeInTheDocument();
      expect(
        document.querySelector(
          '[data-test-subj="ctiRegistrationFailedMessage"]',
        ),
      ).toHaveTextContent(
        'The user code expired before it was confirmed in the Wazuh Console. Close this dialog and register again to get a new code.',
      );
    });

    it('keeps other failure messages as reported', async () => {
      render(
        <ModalCti
          handleModalToggle={handleModalToggleMock}
          statusCTI={{
            status: statusCodes.REGISTRATION_FAILED,
            message: 'access_denied: The user denied the authorization request',
          }}
          refetchStatus={mockRefetchStatus}
        />,
      );

      expect(
        await screen.findByText(
          'access_denied: The user denied the authorization request',
        ),
      ).toBeInTheDocument();
    });
  });

  describe('registration permission', () => {
    it('probes the permission when the environment is not registered', async () => {
      render(
        <ModalCti
          handleModalToggle={handleModalToggleMock}
          statusCTI={defaultStatusCti}
          refetchStatus={mockRefetchStatus}
        />,
      );

      expect(
        await screen.findByRole('button', { name: 'Register deployment' }),
      ).toBeInTheDocument();
      expect(mockedFetchCtiRegistrationPermission).toHaveBeenCalledTimes(1);
    });

    it('does not probe when the environment is already registered', async () => {
      render(
        <ModalCti
          handleModalToggle={handleModalToggleMock}
          statusCTI={{ status: statusCodes.SUCCESS, message: '' }}
          refetchStatus={mockRefetchStatus}
        />,
      );

      expect(
        await screen.findByRole('button', { name: 'Content' }),
      ).toBeInTheDocument();
      expect(mockedFetchCtiRegistrationPermission).not.toHaveBeenCalled();
    });

    it('warns instead of offering to register when the user is denied', async () => {
      mockedFetchCtiRegistrationPermission.mockResolvedValue({
        accessAllowed: false,
        missingPrivileges: [],
      });

      render(
        <ModalCti
          handleModalToggle={handleModalToggleMock}
          statusCTI={defaultStatusCti}
          refetchStatus={mockRefetchStatus}
        />,
      );

      await waitFor(() => {
        expect(
          document.querySelector(
            '[data-test-subj="ctiRegistrationPermissionDenied"]',
          ),
        ).toBeInTheDocument();
      });
      expect(
        screen.getByText('You cannot register this deployment'),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: 'Register deployment' }),
      ).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
    });

    it('drops the registration invitation when the user is denied', async () => {
      mockedFetchCtiRegistrationPermission.mockResolvedValue({
        accessAllowed: false,
        missingPrivileges: [],
      });

      render(
        <ModalCti
          handleModalToggle={handleModalToggleMock}
          statusCTI={defaultStatusCti}
          refetchStatus={mockRefetchStatus}
        />,
      );

      await waitFor(() => {
        expect(
          document.querySelector(
            '[data-test-subj="ctiRegistrationPermissionDenied"]',
          ),
        ).toBeInTheDocument();
      });
      expect(
        screen.queryByText(
          /The Open Feed is already active on this deployment/,
        ),
      ).not.toBeInTheDocument();
    });

    it('lists the missing privileges reported by the indexer', async () => {
      mockedFetchCtiRegistrationPermission.mockResolvedValue({
        accessAllowed: false,
        missingPrivileges: [MISSING_PRIVILEGE],
      });

      render(
        <ModalCti
          handleModalToggle={handleModalToggleMock}
          statusCTI={defaultStatusCti}
          refetchStatus={mockRefetchStatus}
        />,
      );

      expect(await screen.findByText(MISSING_PRIVILEGE)).toBeInTheDocument();
      expect(screen.getByText('Missing privileges:')).toBeInTheDocument();
      // Who can register, and whom to ask.
      expect(
        document.querySelector(
          '[data-test-subj="ctiRegistrationPermissionDeniedWhoCan"]',
        ),
      ).toHaveTextContent('Ask your administrator');
    });

    it('offers no action either way while the probe is in flight', async () => {
      let resolveProbe!: (value: unknown) => void;
      mockedFetchCtiRegistrationPermission.mockReturnValue(
        new Promise(resolve => {
          resolveProbe = resolve;
        }),
      );

      render(
        <ModalCti
          handleModalToggle={handleModalToggleMock}
          statusCTI={defaultStatusCti}
          refetchStatus={mockRefetchStatus}
        />,
      );

      await waitFor(() => {
        expect(
          document.querySelector('[data-test-subj="ctiModalSyncSpinner"]'),
        ).toBeInTheDocument();
      });
      expect(
        screen.queryByRole('button', { name: 'Register deployment' }),
      ).not.toBeInTheDocument();
      expect(
        document.querySelector(
          '[data-test-subj="ctiRegistrationPermissionDenied"]',
        ),
      ).not.toBeInTheDocument();

      await act(async () => {
        resolveProbe({ accessAllowed: true, missingPrivileges: [] });
        await Promise.resolve();
      });

      expect(
        await screen.findByRole('button', { name: 'Register deployment' }),
      ).toBeInTheDocument();
    });

    it('keeps the Register action when the probe cannot be evaluated', async () => {
      mockedFetchCtiRegistrationPermission.mockResolvedValue({
        accessAllowed: true,
        missingPrivileges: [],
      });

      render(
        <ModalCti
          handleModalToggle={handleModalToggleMock}
          statusCTI={defaultStatusCti}
          refetchStatus={mockRefetchStatus}
        />,
      );

      expect(
        await screen.findByRole('button', { name: 'Register deployment' }),
      ).toBeInTheDocument();
      expect(
        document.querySelector(
          '[data-test-subj="ctiRegistrationPermissionDenied"]',
        ),
      ).not.toBeInTheDocument();
    });
  });
});
