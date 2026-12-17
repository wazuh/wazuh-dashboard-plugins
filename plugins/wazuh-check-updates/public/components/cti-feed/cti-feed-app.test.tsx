/* eslint-disable camelcase -- CTI consumer and query fields keep their API names */
jest.mock('../../plugin-services', () => ({
  getCore: jest.fn(),
  getWazuhCore: () => ({
    utils: {
      formatUIDate: (date: string) => `formatted ${date}`,
      webDocumentationLink: (urlPath: string) =>
        `https://documentation.wazuh.com/5.0/${urlPath}`,
    },
  }),
}));

jest.mock('../../services/cti-feed', () => ({
  fetchCtiConsumers: jest.fn(),
  fetchFeedContentCounts: jest.fn(),
  requestCtiContentUpdate: jest.fn(),
}));

jest.mock(
  '../../shared-components/cti-registration/hooks/use-cti-registration-modal',
  () => ({ useCtiRegistrationModal: jest.fn() }),
);

jest.mock(
  '../../shared-components/cti-registration/components/modal-cti',
  () => ({
    ModalCti: () => <div data-test-subj='ctiRegistrationModal' />,
  }),
);

import React from 'react';
import {
  act,
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import '@testing-library/jest-dom';
import { of } from 'rxjs';
import { getCore } from '../../plugin-services';
import {
  fetchCtiConsumers,
  fetchFeedContentCounts,
  requestCtiContentUpdate,
} from '../../services/cti-feed';
import { useCtiRegistrationModal } from '../../shared-components/cti-registration/hooks/use-cti-registration-modal';
import { statusCodes } from '../../../common/constants';
import { ctiFlowState } from '../../services/cti-flow-state';
import { CtiFeedApp } from './cti-feed-app';
import { CTI_SYNC_POLL_MS } from './hooks/use-cti-consumers';

configure({ testIdAttribute: 'data-test-subj' });

const mockAddSuccess = jest.fn();
const mockAddError = jest.fn();
const mockFetchConsumers = fetchCtiConsumers as jest.Mock;
const mockFetchCounts = fetchFeedContentCounts as jest.Mock;
const mockRequestUpdate = requestCtiContentUpdate as jest.Mock;
const mockUseRegistration = useCtiRegistrationModal as jest.Mock;

const COUNTS = {
  rules: 365,
  decoders: 514,
  integrations: 127,
  kvdbs: 49,
  iocs: 672843,
  vulnerabilities: 402878,
};

const consumer = (status: string) => ({
  name: 'public-ruleset-5',
  context: 'ctx',
  type: 'cti:catalog:consumer:ruleset',
  resource: '',
  is_public: true,
  status,
  local_offset: 10,
  remote_offset: 10,
});

/** Waits for the sync state and the content counts to finish loading. */
const settle = async () => {
  await screen.findByText('All feeds are up to date');
  await waitFor(() =>
    expect(screen.getByTestId('ctiFeedContentCount-rules')).toHaveTextContent(
      '365 rules',
    ),
  );
};

describe('CtiFeedApp', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    ctiFlowState.reset();
    (getCore as jest.Mock).mockReturnValue({
      application: {
        currentAppId$: of('cti-feed'),
        getUrlForApp: (appId: string, { path = '' } = {}) =>
          `/app/${appId}${path}`,
        navigateToUrl: jest.fn(),
      },
      notifications: {
        toasts: { addSuccess: mockAddSuccess, addError: mockAddError },
      },
    });
    mockUseRegistration.mockImplementation((initiallyOpen: boolean) => ({
      statusCTI: { status: statusCodes.NOT_FOUND, message: '' },
      loading: false,
      deviceFlowActive: false,
      refetchStatus: jest.fn(),
      isModalOpen: initiallyOpen,
      openModal: jest.fn(),
      toggleModal: jest.fn(),
      onDeviceFlowStarted: jest.fn(),
    }));
    mockFetchConsumers.mockResolvedValue({ data: [consumer('ready')] });
    mockFetchCounts.mockResolvedValue(COUNTS);
    mockRequestUpdate.mockResolvedValue(undefined);
  });

  test('shows the subscription and the feed sync, with what each feed delivered', async () => {
    render(<CtiFeedApp />);

    expect(screen.getByTestId('ctiFeedSubscriptionPanel')).toBeInTheDocument();
    expect(
      await screen.findByText('All feeds are up to date'),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.getByTestId('ctiFeedContent-cti:catalog:consumer:ruleset'),
      ).toHaveTextContent(
        'Delivered: 365 rules · 514 decoders · 127 integrations · 49 KVDBs',
      ),
    );
    // No separate Feed content card any more.
    expect(screen.queryByTestId('ctiFeedContentPanel')).toBeNull();
    expect(screen.queryByTestId('ctiRegistrationModal')).toBeNull();
  });

  test('links the documentation at the end of the page description', async () => {
    render(<CtiFeedApp />);
    await settle();

    const docsLink = screen.getByTestId('ctiFeedDocumentationLink');
    expect(docsLink).toHaveTextContent('View documentation');
    expect(docsLink).toHaveAttribute(
      'href',
      'https://documentation.wazuh.com/5.0/wazuh-cti/index.html',
    );
    expect(docsLink).toHaveAttribute('target', '_blank');
  });

  test('refreshes the feeds and their content counts together', async () => {
    render(<CtiFeedApp />);
    await settle();
    mockFetchConsumers.mockClear();
    mockFetchCounts.mockClear();

    fireEvent.click(screen.getByTestId('ctiFeedSyncRefresh'));

    await waitFor(() => expect(mockFetchCounts).toHaveBeenCalledTimes(1));
    expect(mockFetchConsumers).toHaveBeenCalledTimes(1);
  });

  test('opens the registration modal when asked on arrival', async () => {
    render(<CtiFeedApp openRegistration />);

    // It also reads the status whenever the user comes back to the page.
    expect(mockUseRegistration).toHaveBeenCalledWith(true, {
      refreshOnFocus: true,
    });
    expect(screen.getByTestId('ctiRegistrationModal')).toBeInTheDocument();
    await settle();
  });

  test('shows when the indexer last checked for updates', async () => {
    mockFetchConsumers.mockResolvedValue({
      data: [consumer('ready')],
      last_checked_at: new Date(Date.now() - 5 * 60000).toISOString(),
    });
    render(<CtiFeedApp />);
    await settle();

    expect(screen.getByTestId('ctiFeedLastCheckedAt')).toHaveTextContent(
      'Last checked: 5 minutes ago',
    );
  });

  test('shows a dash when the indexer does not report the last check', async () => {
    render(<CtiFeedApp />);
    await settle();

    expect(screen.getByTestId('ctiFeedLastCheckedAt')).toHaveTextContent(
      'Last checked: -',
    );
  });

  test('checks for updates and reads the last check time back', async () => {
    render(<CtiFeedApp />);
    await settle();
    const checkedAt = new Date(Date.now() - 1000).toISOString();
    mockFetchConsumers.mockResolvedValue({
      data: [consumer('ready')],
      last_checked_at: checkedAt,
    });

    fireEvent.click(screen.getByTestId('ctiFeedCheckForUpdatesButton'));

    await waitFor(() =>
      expect(mockAddSuccess).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Checking for updates' }),
      ),
    );
    expect(mockRequestUpdate).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(screen.getByTestId('ctiFeedLastCheckedAt')).toHaveTextContent(
        'Last checked: a few seconds ago',
      ),
    );
    // The check started an update: in progress until the feeds can tell.
    expect(screen.getByTestId('ctiFeedCheckForUpdatesButton')).toBeDisabled();
    expect(screen.getByTestId('ctiFeedSyncSummaryTitle')).toHaveTextContent(
      'Content update in progress',
    );
  });

  test('reports a failed update check', async () => {
    const error = new Error('Forbidden');
    mockRequestUpdate.mockRejectedValue(error);
    render(<CtiFeedApp />);
    await settle();

    fireEvent.click(screen.getByTestId('ctiFeedCheckForUpdatesButton'));

    await waitFor(() =>
      expect(mockAddError).toHaveBeenCalledWith(error, {
        title: 'Could not check for updates',
      }),
    );
    expect(mockAddSuccess).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(
        screen.getByTestId('ctiFeedCheckForUpdatesButton'),
      ).not.toBeDisabled(),
    );
  });

  test('shows an update already running as in progress, without an error', async () => {
    const error = Object.assign(new Error('Conflict'), {
      body: {
        statusCode: 409,
        error: 'Conflict',
        message:
          'Could not update the CTI content: A content update is already in progress.',
      },
    });
    mockRequestUpdate.mockRejectedValue(error);
    render(<CtiFeedApp />);
    await settle();

    fireEvent.click(screen.getByTestId('ctiFeedCheckForUpdatesButton'));

    await waitFor(() =>
      expect(screen.getByTestId('ctiFeedSyncSummaryTitle')).toHaveTextContent(
        'Content update in progress',
      ),
    );
    expect(screen.getByTestId('ctiFeedCheckForUpdatesButton')).toBeDisabled();
    expect(mockAddError).not.toHaveBeenCalled();
  });

  test('reports the server message of a failed update check', async () => {
    const error = Object.assign(new Error('Service Unavailable'), {
      body: {
        statusCode: 503,
        error: 'Service Unavailable',
        message: 'Could not update the CTI content: no indexer available',
      },
    });
    mockRequestUpdate.mockRejectedValue(error);
    render(<CtiFeedApp />);
    await settle();

    fireEvent.click(screen.getByTestId('ctiFeedCheckForUpdatesButton'));

    await waitFor(() => expect(mockAddError).toHaveBeenCalledTimes(1));
    const [reported, options] = mockAddError.mock.calls[0];
    expect(reported).toBeInstanceOf(Error);
    expect(reported.message).toBe(
      'Could not update the CTI content: no indexer available',
    );
    expect(reported.body).toBe(error.body);
    expect(options).toEqual({ title: 'Could not check for updates' });
  });

  test('follows a running sync until it finishes, then refreshes the counts', async () => {
    jest.useFakeTimers();
    try {
      mockFetchConsumers
        .mockResolvedValueOnce({ data: [consumer('running')] })
        .mockResolvedValue({ data: [consumer('ready')] });

      render(<CtiFeedApp />);
      await screen.findByText('Syncing new content');
      expect(mockFetchCounts).toHaveBeenCalledTimes(1);

      await act(async () => {
        jest.advanceTimersByTime(CTI_SYNC_POLL_MS);
        await Promise.resolve();
      });

      await screen.findByText('All feeds are up to date');
      await waitFor(() => expect(mockFetchCounts).toHaveBeenCalledTimes(2));
      expect(mockFetchConsumers).toHaveBeenCalledTimes(2);

      // Nothing syncs any more: no further reads.
      await act(async () => {
        jest.advanceTimersByTime(5 * 60000);
        await Promise.resolve();
      });
      expect(mockFetchConsumers).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
    }
  });

  test('keeps Check for updates disabled while a feed syncs', async () => {
    mockFetchConsumers.mockResolvedValue({ data: [consumer('running')] });

    render(<CtiFeedApp />);
    await screen.findByText('Syncing new content');

    const button = screen.getByTestId('ctiFeedCheckForUpdatesButton');
    expect(button).toBeDisabled();
    fireEvent.mouseOver(button.parentElement as HTMLElement);
    expect(
      await screen.findByText(/A content update is in progress/),
    ).toBeInTheDocument();
  });

  test('reads the feed sync again when the registration or the plan changes', async () => {
    ctiFlowState.setSubscription({
      status: 200,
      message: {
        is_registered: true,
        plan: { name: 'Open', is_public: true },
      },
    });
    render(<CtiFeedApp />);
    await settle();
    expect(mockFetchConsumers).toHaveBeenCalledTimes(1);

    // A status read finds the plan changed (in the Wazuh Console, for example).
    act(() => {
      ctiFlowState.setSubscription({
        status: 200,
        message: {
          is_registered: true,
          plan: { name: 'Professional', is_public: false },
        },
      });
    });

    await waitFor(() => expect(mockFetchConsumers).toHaveBeenCalledTimes(2));
    // The change started an update: shown as running before any feed syncs.
    expect(screen.getByTestId('ctiFeedCheckForUpdatesButton')).toBeDisabled();
    // The feeds still hold the Open catalog: the new plan's content is coming.
    expect(screen.getByTestId('ctiFeedSyncSummaryTitle')).toHaveTextContent(
      'The Professional feed content is on its way',
    );
  });

  test('does not read the feed sync again when the status is only unknown', async () => {
    ctiFlowState.setSubscription({
      status: 200,
      message: {
        is_registered: true,
        plan: { name: 'Open', is_public: true },
      },
    });
    render(<CtiFeedApp />);
    await settle();

    act(() => {
      ctiFlowState.setSubscription({ status: 502, message: null });
    });
    act(() => {
      ctiFlowState.setSubscription({
        status: 200,
        message: {
          is_registered: true,
          plan: { name: 'Open', is_public: true },
        },
      });
    });

    expect(mockFetchConsumers).toHaveBeenCalledTimes(1);
  });
});
