import React from 'react';
import { act, render, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { useUserPreferences } from '../hooks';
import { getAvailableUpdates } from '../services';
import { areThereNewUpdates } from '../utils';
import { UpdatesNotification } from './updates-notification';
import userEvent from '@testing-library/user-event';
import { API_UPDATES_STATUS } from '../../common/types';
import { ctiUpsellBarVisible$ } from '../services/cti-upsell-bar-state';

jest.mock(
  '../../../../node_modules/@elastic/eui/lib/services/accessibility/html_id_generator',
  () => ({
    htmlIdGenerator: () => () => 'htmlId',
  }),
);

jest.mock('../plugin-services', () => ({
  getCore: jest.fn().mockReturnValue({
    application: {
      navigateToApp: () => 'http://url',
      getUrlForApp: (appId: string) => appId,
    },
    http: {
      basePath: {
        prepend: () => 'http://url',
      },
    },
  }),
}));

jest.mock('react-use/lib/useObservable', () => () => {});

const mockedGetAvailableUpdates = getAvailableUpdates as jest.Mock;
jest.mock('../services/available-updates');

const mockedUseUserPreferences = useUserPreferences as jest.Mock;
jest.mock('../hooks/user-preferences');

const mockedAreThereNewUpdates = areThereNewUpdates as jest.Mock;
jest.mock('../utils/are-there-new-updates');

describe('UpdatesNotification component', () => {
  afterEach(() => {
    ctiUpsellBarVisible$.next(false);
  });

  test('should return the nofication component', async () => {
    mockedGetAvailableUpdates.mockImplementation(() => ({
      current_version: 'v4.3.1',
      status: 'availableUpdates' as API_UPDATES_STATUS,
      last_check_date_dashboard: new Date('2023-09-30T14:00:00.000Z'),
      last_available_patch: {
        description:
          '## Manager\r\n\r\n### Fixed\r\n\r\n- Fixed a crash when overwrite rules are triggered...',
        published_date: '2022-05-18T10:12:43Z',
        semver: { major: 4, minor: 3, patch: 8 },
        tag: 'v4.3.8',
        title: 'Wazuh v4.3.8',
      },
    }));
    mockedUseUserPreferences.mockImplementation(() => ({
      isLoading: false,
      userPreferences: {
        last_dismissed_updates: { last_patch: 'v4.3.1' },
        hide_update_notifications: false,
      },
    }));
    mockedAreThereNewUpdates.mockImplementation(() => true);
    const appWrapper = document.createElement('div');
    appWrapper.id = 'app-wrapper';
    document.body.appendChild(appWrapper);

    const { container, getByText, getByRole } = render(<UpdatesNotification />);

    expect(container).toMatchSnapshot();

    const message = await waitFor(() => getByText('New release is available!'));
    expect(message).toBeInTheDocument();

    const releaseNotesLink = getByText(
      'Go to the API configuration page for details',
    );
    expect(releaseNotesLink).toBeInTheDocument();

    const dismissCheck = getByText('Disable updates notifications');
    expect(dismissCheck).toBeInTheDocument();

    const checkUpdatesButton = getByRole('button', { name: 'Dismiss' });
    expect(checkUpdatesButton).toBeInTheDocument();

    const bar = getByRole('region', { name: 'New release notification' });
    expect(bar).toHaveClass('euiBottomBar--sticky');
    // Kept out of PDF reports
    expect(bar).toHaveClass('hide-for-sharing');
    expect(appWrapper).toContainElement(bar);
    expect(document.body.style.paddingBottom).toBe('');
    appWrapper.remove();
  });

  test('should return null when user close notification', async () => {
    mockedGetAvailableUpdates.mockImplementation(() => ({
      current_version: 'v4.3.1',
      status: 'availableUpdates' as API_UPDATES_STATUS,
      last_check_date_dashboard: new Date('2023-09-30T14:00:00.000Z'),
      last_available_patch: {
        description:
          '## Manager\r\n\r\n### Fixed\r\n\r\n- Fixed a crash when overwrite rules are triggered...',
        published_date: '2022-05-18T10:12:43Z',
        semver: { major: 4, minor: 3, patch: 8 },
        tag: 'v4.3.8',
        title: 'Wazuh v4.3.8',
      },
    }));
    mockedUseUserPreferences.mockImplementation(() => ({
      isLoading: false,
      userPreferences: {
        last_dismissed_updates: { last_patch: 'v4.3.1' },
        hide_update_notifications: false,
      },
      updateUserPreferences: () => {},
    }));
    mockedAreThereNewUpdates.mockImplementation(() => true);

    const { container, getByRole } = render(<UpdatesNotification />);

    const closeButton = await waitFor(() =>
      getByRole('button', { name: 'Dismiss' }),
    );
    expect(closeButton).toBeInTheDocument();
    await userEvent.click(closeButton);

    expect(container).toMatchSnapshot();

    const firstChild = container.firstChild;
    expect(firstChild).toBeNull();
  });

  test('should return null when is loading', () => {
    mockedUseUserPreferences.mockImplementation(() => ({
      isLoading: true,
    }));

    const { container } = render(<UpdatesNotification />);

    expect(container).toMatchSnapshot();

    const firstChild = container.firstChild;
    expect(firstChild).toBeNull();
  });

  test('should return null when there are no available updates', async () => {
    mockedGetAvailableUpdates.mockImplementation(() => ({
      current_version: 'v4.3.8',
      status: 'upToDate' as API_UPDATES_STATUS,
      last_check_date_dashboard: new Date('2023-09-30T14:00:00.000Z'),
    }));
    mockedUseUserPreferences.mockImplementation(() => ({
      isLoading: false,
      userPreferences: { hide_update_notifications: false },
    }));
    mockedAreThereNewUpdates.mockImplementation(() => undefined);

    const { container } = render(<UpdatesNotification />);

    expect(container).toMatchSnapshot();

    const firstChild = await waitFor(() => container.firstChild);
    expect(firstChild).toBeNull();
  });

  test('should return null when user dismissed notifications for future', async () => {
    mockedUseUserPreferences.mockImplementation(() => ({
      isLoading: false,
      userPreferences: {
        last_dismissed_updates: { last_patch: 'v4.3.1' },
        hide_update_notifications: true,
      },
    }));

    const { container } = render(<UpdatesNotification />);

    expect(container).toMatchSnapshot();

    const firstChild = await waitFor(() => container.firstChild);
    expect(firstChild).toBeNull();
  });

  test('should return null when user already dismissed the notifications for available updates', async () => {
    mockedGetAvailableUpdates.mockImplementation(() => ({
      current_version: 'v4.3.1',
      status: 'availableUpdates' as API_UPDATES_STATUS,
      last_check_date_dashboard: new Date('2023-09-30T14:00:00.000Z'),
      last_available_patch: {
        description:
          '## Manager\r\n\r\n### Fixed\r\n\r\n- Fixed a crash when overwrite rules are triggered...',
        published_date: '2022-05-18T10:12:43Z',
        semver: { major: 4, minor: 3, patch: 8 },
        tag: 'v4.3.8',
        title: 'Wazuh v4.3.8',
      },
    }));
    mockedUseUserPreferences.mockImplementation(() => ({
      isLoading: false,
      userPreferences: {
        last_dismissed_updates: { last_patch: 'v4.3.8' },
        hide_update_notifications: false,
      },
    }));
    mockedAreThereNewUpdates.mockImplementation(() => false);

    const { container } = render(<UpdatesNotification />);

    expect(container).toMatchSnapshot();

    const firstChild = await waitFor(() => container.firstChild);
    expect(firstChild).toBeNull();
  });

  test('should wait until the CTI upsell bar is no longer visible', async () => {
    mockedGetAvailableUpdates.mockImplementation(() => ({
      current_version: 'v4.3.1',
      status: 'availableUpdates' as API_UPDATES_STATUS,
      last_check_date_dashboard: new Date('2023-09-30T14:00:00.000Z'),
      last_available_patch: {
        description: 'Release notes',
        published_date: '2022-05-18T10:12:43Z',
        semver: { major: 4, minor: 3, patch: 8 },
        tag: 'v4.3.8',
        title: 'Wazuh v4.3.8',
      },
    }));
    mockedUseUserPreferences.mockImplementation(() => ({
      isLoading: false,
      userPreferences: {
        last_dismissed_updates: { last_patch: 'v4.3.1' },
        hide_update_notifications: false,
      },
    }));
    mockedAreThereNewUpdates.mockImplementation(() => true);
    ctiUpsellBarVisible$.next(true);

    const { queryByText, findByText } = render(<UpdatesNotification />);

    await waitFor(() => expect(mockedGetAvailableUpdates).toHaveBeenCalled());
    expect(queryByText('New release is available!')).not.toBeInTheDocument();

    act(() => {
      ctiUpsellBarVisible$.next(false);
    });

    expect(await findByText('New release is available!')).toBeInTheDocument();
  });
});
