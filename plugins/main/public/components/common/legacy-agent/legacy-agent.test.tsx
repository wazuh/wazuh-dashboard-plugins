import React from 'react';
import { render, screen } from '@testing-library/react';
import { isLegacyAgent, isLegacyAgentVersion } from './legacy-agent';
import { LegacyAgentNotice } from './legacy-agent-notice';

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

describe('LegacyAgentNotice', () => {
  it('names the cause and the upgrade', () => {
    const { container } = render(<LegacyAgentNotice kind='sca' />);
    expect(
      container.querySelector('[data-test-subj="wzLegacyAgentNotice"]'),
    ).toBeTruthy();
    expect(screen.getByText(/below 5\.0\.0/)).toBeTruthy();
    expect(screen.getByText(/configuration assessment data/)).toBeTruthy();
    expect(screen.getByText(/Upgrade the agent/)).toBeTruthy();
  });
});
