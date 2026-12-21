import React from 'react';
import { render } from '@testing-library/react';
import '@testing-library/jest-dom';
import { agentsTableActions } from './actions';
import { Agent } from '../../types';

jest.mock('../../../../react-services/navigation-service', () => ({
  getInstance: jest.fn(),
}));

const getUpgradeAction = (pendingUpgradeAgentIds?: Set<string>) =>
  agentsTableActions(jest.fn(), jest.fn(), jest.fn(), '5.0.0', {
    setIsRemoveModalVisible: jest.fn(),
    setIsScanVulnerabilitiesModalVisible: jest.fn(),
    pendingUpgradeAgentIds,
  }).find(action => action['data-test-subj'] === 'action-upgrade');

const agent = {
  id: '001',
  status: 'active',
  version: '4.14.0',
} as Agent;

describe('agentsTableActions upgrade', () => {
  it('is enabled for an active, outdated agent that is not upgrading', () => {
    const upgradeAction = getUpgradeAction();

    expect(upgradeAction.enabled(agent)).toBe(true);
  });

  it('is disabled for an agent that is already upgrading', () => {
    const upgradeAction = getUpgradeAction(new Set(['001']));

    expect(upgradeAction.enabled(agent)).toBe(false);
  });

  it('explains why the upgrade is disabled for an agent that is already upgrading', () => {
    const upgradeAction = getUpgradeAction(new Set(['001']));

    const name = upgradeAction.name(agent);
    const { getByText } = render(<>{name}</>);

    expect(getByText('Upgrade')).toBeInTheDocument();
    expect(name.props.content).toBe(
      'The agent is being upgraded. Wait until it reports the new version.',
    );
  });
});
