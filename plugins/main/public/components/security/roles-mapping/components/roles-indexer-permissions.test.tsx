import '@testing-library/jest-dom';
import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { GetPoliciesService } from '../../policies/services';
import { RolesIndexerPermissions } from './roles-indexer-permissions';

const mockHandleError = jest.fn();

jest.mock('../../policies/services', () => ({ GetPoliciesService: jest.fn() }));
jest.mock('../../../../react-services/common-services', () => ({
  getErrorOrchestrator: () => ({ handleError: mockHandleError }),
}));
jest.mock('../../components/indexer-permissions-callout', () => ({
  RolesIndexerPermissionsCallout: () => <div>warning</div>,
}));

const getPolicies = GetPoliciesService as jest.Mock;
const role = (id: number, policies: number[]) => ({
  id,
  name: `role-${id}`,
  policies,
  users: [],
  rules: [],
});
const ROLES = [role(1, [1]), role(100, [100])];
const POLICIES = [
  { id: 1, resources: ['agent:id:*', 'agent:group:*'] },
  { id: 100, resources: ['agent:group:web'] },
].map(({ id, resources }) => ({
  id,
  name: `policy-${id}`,
  policy: { actions: ['agent:read'], resources, effect: 'allow' },
}));

const renderWith = async (selectedRoleIds: number[]) => {
  render(
    <RolesIndexerPermissions roles={ROLES} selectedRoleIds={selectedRoleIds} />,
  );
  await act(async () => {
    await Promise.resolve();
  });
};

describe('RolesIndexerPermissions', () => {
  beforeEach(() => {
    mockHandleError.mockClear();
    getPolicies.mockReset();
    getPolicies.mockResolvedValue({ data: POLICIES, total: POLICIES.length });
  });

  it('warns when a selected role limits the agents', async () => {
    await renderWith([100]);

    expect(await screen.findByText('warning')).toBeInTheDocument();
  });

  it.each([
    ['no role is selected', []],
    ['the selected role gives access to all the agents', [1]],
    ['another selected role gives access to all the agents', [1, 100]],
  ])('does not warn when %s', async (_case, selectedRoleIds) => {
    await renderWith(selectedRoleIds);

    expect(getPolicies).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('warning')).not.toBeInTheDocument();
  });

  it('logs the error and shows nothing when the policies cannot be loaded', async () => {
    getPolicies.mockRejectedValue(new Error('Permission denied'));
    await renderWith([100]);

    await waitFor(() =>
      expect(mockHandleError).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'UI', store: false }),
      ),
    );
    expect(screen.queryByText('warning')).not.toBeInTheDocument();
  });
});
