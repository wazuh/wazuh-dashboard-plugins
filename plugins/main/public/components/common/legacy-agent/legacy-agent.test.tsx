import React from 'react';
import { render, screen } from '@testing-library/react';
import {
  isLegacyAffectedApp,
  isLegacyAgent,
  isLegacyAgentVersion,
} from './legacy-agent';
import {
  LegacyAgentBadge,
  LegacyAgentBanner,
  LegacyAgentUnavailable,
} from './legacy-agent-notice';

describe('isLegacyAgentVersion', () => {
  it.each([
    ['Wazuh v4.14.11', true],
    ['v4.9.0', true],
    ['4.14.11', true],
    ['Wazuh v5.0.0', false],
    ['5.1.2', false],
    ['-', false],
    ['', false],
    [undefined, false],
    [null, false],
  ])('%s -> %s', (version, expected) => {
    expect(isLegacyAgentVersion(version as string)).toBe(expected);
  });
});

describe('isLegacyAgent', () => {
  it('reads the agent version', () => {
    expect(isLegacyAgent({ version: 'Wazuh v4.14.11' })).toBe(true);
    expect(isLegacyAgent({ version: 'Wazuh v5.0.0' })).toBe(false);
    expect(isLegacyAgent(undefined)).toBe(false);
  });
});

describe('legacy agent components', () => {
  it('shows the banner with the cause and the upgrade', () => {
    const { container } = render(<LegacyAgentBanner />);
    expect(
      container.querySelector('[data-test-subj="wzLegacyAgentBanner"]'),
    ).toBeTruthy();
    expect(screen.getAllByText(/below 5\.0\.0/).length).toBeGreaterThan(0);
    expect(screen.getByText(/not a clean result/)).toBeTruthy();
    expect(
      screen.getByText(/protocol the 5\.0 manager no longer accepts/),
    ).toBeTruthy();
    expect(screen.getByText(/Upgrade the agent/)).toBeTruthy();
  });

  it('shows the badge and the placeholder', () => {
    const { container } = render(
      <>
        <LegacyAgentBadge />
        <LegacyAgentUnavailable />
      </>,
    );
    expect(screen.getByText('Needs agent 5.0.0+')).toBeTruthy();
    expect(
      container.querySelector('[data-test-subj="wzLegacyAgentUnavailable"]'),
    ).toBeTruthy();
    expect(screen.getByText(/Not reported by this agent version/)).toBeTruthy();
  });
});

describe('isLegacyAffectedApp', () => {
  it('is true for the modules fed by state data only', () => {
    expect(isLegacyAffectedApp('it-hygiene')).toBe(true);
    expect(isLegacyAffectedApp('file-integrity-monitoring')).toBe(true);
    expect(isLegacyAffectedApp('threat-hunting')).toBe(false);
    expect(isLegacyAffectedApp(undefined)).toBe(false);
  });
});
