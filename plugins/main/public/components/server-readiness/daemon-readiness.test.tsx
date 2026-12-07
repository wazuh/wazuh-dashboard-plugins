/* eslint-disable camelcase -- the manager API responses are snake_case */
import React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { DaemonReadiness } from './daemon-readiness';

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

const openPopover = () =>
  fireEvent.click(
    document.querySelector(
      '[data-test-subj="server-readiness-state-link"]',
    ) as Element,
  );

const processLabels = () =>
  Array.from(
    document.querySelectorAll('[data-test-subj="server-readiness-process"]'),
  ).map(bubble => bubble.getAttribute('aria-label'));

describe('DaemonReadiness', () => {
  it('says on each icon whether the daemon runs and is ready', () => {
    render(
      <DaemonReadiness
        node={{
          'wazuh-manager-analysisd': analysisd({ standard: space('failed') }),
          'wazuh-manager-authd': { ready: true, running: true },
          'wazuh-manager-remoted': { ready: false, running: false },
          ready: false,
        }}
      />,
    );
    expect(processLabels()).toEqual([
      'Running · Not ready',
      'Running · Ready',
      'Not running',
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
    expect(rows('server-readiness-state-link')).toEqual([]);
    expect(rows('server-readiness-advice')).toEqual([]);
  });

  it('links a syncing daemon to what it syncs and says to wait', () => {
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

    openPopover();
    // The state is on the link already; the row adds only what is new.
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
    // A stopped daemon has nothing to open.
    expect(rows('server-readiness-state-link')).toEqual(['Sync failed']);
    expect(rows('server-readiness-advice')[0]).toBe(
      'Check the manager logs on this node. New findings may be delayed until the content sync completes.',
    );
  });

  it('gives a blocker its own state when it differs from the daemon', () => {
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
    openPopover();
    expect(rows('server-readiness-blocker')).toEqual([
      'Content space "custom"SyncingNever synced',
      'Content space "standard"Never synced',
    ]);
  });

  it('links a ready daemon to what it has loaded, and leaves plain ones as text', () => {
    render(
      <DaemonReadiness
        node={{
          'wazuh-manager-authd': { ready: true, running: true },
          'wazuh-manager-db': {
            ready: true,
            running: true,
            global: { available: true },
          },
          ready: true,
        }}
      />,
    );
    expect(rows('server-readiness-details-link')).toEqual(['Database']);
    fireEvent.click(
      document.querySelector(
        '[data-test-subj="server-readiness-details-link"]',
      ) as Element,
    );
    expect(rows('server-readiness-detail')).toEqual([
      'Global databaseAvailable',
    ]);
  });
});
