/* eslint-disable camelcase -- the manager API responses are snake_case */
import React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { DaemonReadiness } from './daemon-readiness';

const mockNavigateToUrl = jest.fn();

// Turns a click on a link into an in-app navigation, as the platform's RedirectAppLinks does.
jest.mock(
  '../../../../../src/plugins/opensearch_dashboards_react/public',
  () => ({
    RedirectAppLinks: ({
      application,
      children,
    }: {
      application: { navigateToUrl: (url: string) => void };
      children: React.ReactNode;
    }) => (
      <div
        onClick={event => {
          const link = (event.target as HTMLElement).closest('a');
          if (link) {
            event.preventDefault();
            application.navigateToUrl(link.getAttribute('href') as string);
          }
        }}
      >
        {children}
      </div>
    ),
  }),
);

jest.mock('../../kibana-services', () => ({
  getCore: () => ({ application: { navigateToUrl: mockNavigateToUrl } }),
}));

jest.mock('../../react-services/time-service', () => ({
  formatUIDate: (date: number) => new Date(date).toISOString(),
}));

const space = (status: string) => ({
  available: false,
  enabled: true,
  status,
  last_successful_update: 0,
});

const analysisd = (spaces: Record<string, ReturnType<typeof space>>) => ({
  ready: false,
  running: true,
  spaces,
});

const rows = (testSubj: string) =>
  Array.from(document.querySelectorAll(`[data-test-subj="${testSubj}"]`)).map(
    row => row.textContent,
  );

const tiles = () =>
  Array.from(
    document.querySelectorAll('[data-test-subj="server-readiness-daemon"]'),
  );

const openTile = (index = 0) => fireEvent.click(tiles()[index]);

describe('DaemonReadiness', () => {
  it('makes every tile a button that opens what the daemon reports', () => {
    render(
      <DaemonReadiness
        node={{
          'wazuh-manager-authd': { ready: true, running: true },
          'wazuh-manager-remoted': { ready: false, running: false },
          ready: false,
        }}
      />,
    );
    expect(tiles().map(tile => tile.tagName)).toEqual(['BUTTON', 'BUTTON']);
    expect(tiles()[0].getAttribute('aria-expanded')).toBe('false');

    openTile(0);
    expect(tiles()[0].getAttribute('aria-expanded')).toBe('true');
    expect(rows('server-readiness-process')).toEqual([
      'Agent enrollment · Running · Ready',
    ]);
    expect(rows('server-readiness-no-details')).toEqual([
      'The daemon reports no other details.',
    ]);
  });

  it('shows each ready daemon with its role, and no advice', () => {
    render(
      <DaemonReadiness
        node={{
          'wazuh-manager-remoted': { ready: true, running: true },
          'wazuh-manager-authd': { ready: true, running: true },
          ready: true,
        }}
      />,
    );
    expect(rows('server-readiness-summary')).toEqual(['Ready']);
    expect(rows('server-readiness-daemon')).toEqual([
      'authdAgent enrollment',
      'remotedAgent connections',
    ]);
    expect(rows('server-readiness-advice')).toEqual([]);
  });

  it('says what a syncing daemon waits for and to wait', () => {
    render(
      <DaemonReadiness
        node={{
          'wazuh-manager-analysisd': analysisd({ standard: space('updating') }),
          ready: false,
        }}
      />,
    );
    expect(rows('server-readiness-summary')).toEqual(['Not ready · syncing']);
    expect(rows('server-readiness-daemon')).toEqual(['analysisdSyncing']);
    expect(rows('server-readiness-blocker')).toEqual([]);

    openTile();
    // The header says the state already; the row adds only what is new.
    expect(rows('server-readiness-blocker')).toEqual([
      'Content space "standard"Never synced',
    ]);
    expect(rows('server-readiness-advice')[0]).toContain(
      "New findings may be delayed until the sync completes. If it doesn't finish",
    );
  });

  it('says to act when a sync failed or a daemon stopped', () => {
    render(
      <DaemonReadiness
        node={{
          'wazuh-manager-analysisd': analysisd({ standard: space('failed') }),
          'wazuh-manager-remoted': { ready: false, running: false },
          ready: false,
        }}
      />,
    );
    expect(rows('server-readiness-summary')).toEqual([
      'Not ready · needs attention',
    ]);
    expect(rows('server-readiness-daemon')).toEqual([
      'analysisdSync failed',
      'remotedNot running',
    ]);
    expect(rows('server-readiness-advice')[0]).toBe(
      'Check the manager logs on this node. New findings may be delayed until the content sync completes.',
    );

    // A stopped daemon has nothing more to say than its state.
    openTile(1);
    expect(rows('server-readiness-process')).toEqual([
      'Agent connections · Not running',
    ]);
    expect(rows('server-readiness-blocker')).toEqual([]);
  });

  it('gives a blocker its own state when it differs from the daemon', () => {
    render(
      <DaemonReadiness
        node={{
          'wazuh-manager-analysisd': {
            ...analysisd({ standard: space('failed') }),
            ioc: { url_full: space('updating') },
          },
          ready: false,
        }}
      />,
    );
    openTile();
    expect(rows('server-readiness-blocker')).toEqual([
      'Content space "standard"Never synced',
      'IOC database "url_full"SyncingNever synced',
    ]);
  });

  it('says once how many of a group are not ready, which the group lists', () => {
    render(
      <DaemonReadiness
        node={{
          'wazuh-manager-analysisd': analysisd({
            custom: space('updating'),
            standard: space('failed'),
          }),
          ready: false,
        }}
      />,
    );
    openTile();
    expect(rows('server-readiness-blocker')).toEqual([
      'Content spaces: 2 not ready',
    ]);
  });

  it('shows every group the daemon reports, opening those with problems', () => {
    render(
      <DaemonReadiness
        node={{
          'wazuh-manager-analysisd': {
            ...analysisd({ standard: { ...space('ready'), available: true } }),
            ioc: {
              hash_md5: { ...space('failed'), hash: '' },
              url_full: {
                available: true,
                status: 'ready',
                hash: 'e9e6f80ecda0dd0b339bdea66f2236ce13e01ff17f2ed5aec7c10c63353bf6de',
                last_successful_update: 0,
              },
            },
          },
          ready: false,
        }}
      />,
    );
    openTile();
    const groups = Array.from(
      document.querySelectorAll('[data-test-subj="server-readiness-group"]'),
    );
    expect(
      groups.map(group => [
        group.querySelector('.euiAccordion__button')?.textContent,
        group.querySelector('.euiAccordion__optionalAction')?.textContent,
        group
          .querySelector('.euiAccordion__button')
          ?.getAttribute('aria-expanded'),
      ]),
    ).toEqual([
      ['Content spaces', '1 of 1 ready', 'false'],
      // Only the group with a failure opens by itself.
      ['IOC databases', '1 of 2 ready', 'true'],
    ]);
    expect(rows('server-readiness-entry')).toEqual([
      'standardReadyNever synced',
      'hash_md5Sync failedNever synced',
      'url_fullReadyNever synced',
    ]);

    // An entry opens the fields its line does not show.
    const entry = document.querySelectorAll(
      '[data-test-subj="server-readiness-entry"]',
    )[2];
    expect(entry.tagName).toBe('BUTTON');
    fireEvent.click(entry);
    expect(rows('server-readiness-field')).toEqual(['Hashe9e6f80e…353bf6de']);
  });

  it('shows the sections of a ready daemon', () => {
    render(
      <DaemonReadiness
        node={{
          'wazuh-manager-remoted': {
            ready: true,
            running: true,
            keystore: { readable: true, agents_loaded: 2, entries_skipped: 0 },
            enrollment_password: { ready: true },
          },
          ready: true,
        }}
      />,
    );
    openTile();
    expect(rows('server-readiness-section')).toEqual([
      'KeystoreReadableYesAgents loaded2Entries skipped0',
      'Enrollment passwordReadyYes',
    ]);
  });

  it('links each daemon and the advice to the node logs', () => {
    const getLogsUrl = jest.fn(
      (daemon?: string) => `#/manager/?tab=logs&search=${daemon ?? ''}`,
    );
    render(
      <DaemonReadiness
        node={{
          'wazuh-manager-analysisd': analysisd({ standard: space('failed') }),
          ready: false,
        }}
        getLogsUrl={getLogsUrl}
      />,
    );
    expect(
      document
        .querySelector('[data-test-subj="server-readiness-advice-logs-link"]')
        ?.getAttribute('href'),
    ).toBe('#/manager/?tab=logs&search=');
    openTile();
    expect(
      document
        .querySelector('[data-test-subj="server-readiness-logs-link"]')
        ?.getAttribute('href'),
    ).toBe('#/manager/?tab=logs&search=wazuh-manager-analysisd');
  });

  it('quotes the manager explanation once, in the callout', () => {
    render(
      <DaemonReadiness
        node={{
          'wazuh-manager-db': {
            ready: false,
            running: true,
            reason: 'Timeout',
          },
          ready: false,
        }}
      />,
    );
    openTile();
    expect(rows('server-readiness-blocker')).toEqual([
      'Status endpointTimeout',
    ]);
    expect(rows('server-readiness-field')).toEqual([]);
    expect(rows('server-readiness-no-details')).toHaveLength(1);
  });

  it('opens the logs inside the app, without reloading the page', () => {
    render(
      <DaemonReadiness
        node={{
          'wazuh-manager-analysisd': analysisd({ standard: space('failed') }),
          ready: false,
        }}
        getLogsUrl={daemon =>
          `/app/logs#/manager/?tab=logs&search=${daemon ?? ''}`
        }
      />,
    );
    mockNavigateToUrl.mockClear();
    fireEvent.click(
      document.querySelector(
        '[data-test-subj="server-readiness-advice-logs-link"]',
      ) as Element,
    );
    openTile();
    fireEvent.click(
      document.querySelector(
        '[data-test-subj="server-readiness-logs-link"]',
      ) as Element,
    );
    expect(mockNavigateToUrl.mock.calls).toEqual([
      ['/app/logs#/manager/?tab=logs&search='],
      ['/app/logs#/manager/?tab=logs&search=wazuh-manager-analysisd'],
    ]);
  });
});
