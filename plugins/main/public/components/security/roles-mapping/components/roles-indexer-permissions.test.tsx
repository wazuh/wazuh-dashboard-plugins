import '@testing-library/jest-dom';
import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { GetPoliciesByIdsService } from '../../policies/services';
import { RolesIndexerPermissions } from './roles-indexer-permissions';

const mockHandleError = jest.fn();

jest.mock('../../policies/services', () => ({
  GetPoliciesByIdsService: jest.fn(),
}));
jest.mock('../../../../react-services/common-services', () => ({
  getErrorOrchestrator: () => ({ handleError: mockHandleError }),
}));
jest.mock('../../../../../common/services/web_documentation', () => ({
  webDocumentationLink: (path: string) => `https://docs.example/${path}`,
}));
jest.mock('../../components/users-and-data-access-link', () => ({
  UsersAndDataAccessLink: () => <>Users and data access</>,
}));

const getPolicies = GetPoliciesByIdsService as jest.Mock;
const role = (id: number, policies: number[]) => ({
  id,
  name: `role-${id}`,
  policies,
  users: [],
  rules: [],
});
const ALL_AGENTS = 1;
const WEB = 100;
const NOT_001 = 101;
// Sorted by name in the form, not by ID as the API applies them.
const ROLES = [
  role(103, [NOT_001]),
  role(1, [ALL_AGENTS]),
  role(100, [WEB]),
  role(101, [WEB, NOT_001]),
  role(102, [NOT_001, WEB]),
  role(104, []),
];
const POLICIES = [
  { id: ALL_AGENTS, resources: ['agent:id:*'], effect: 'allow' },
  { id: WEB, resources: ['agent:group:web'], effect: 'allow' },
  { id: NOT_001, resources: ['agent:id:1'], effect: 'deny' },
].map(({ id, resources, effect }) => ({
  id,
  name: `policy-${id}`,
  policy: { actions: ['agent:read'], resources, effect },
}));

const WEB_QUERY = '{"terms":{"wazuh.agent.groups":["web"]}}';
const NOT_001_CLAUSE = '"must_not":[{"terms":{"wazuh.agent.id":["001"]}}]';
const UNKNOWN = 'Could not check the policies of the selected roles';

const flush = () =>
  act(async () => {
    await new Promise(resolve => setTimeout(resolve, 0));
  });
const form = (selectedRoleIds: number[]) => (
  <RolesIndexerPermissions roles={ROLES} selectedRoleIds={selectedRoleIds} />
);
const renderWith = async (selectedRoleIds: number[]) => {
  const result = render(form(selectedRoleIds));
  await flush();
  return result;
};

describe('RolesIndexerPermissions', () => {
  beforeEach(() => {
    mockHandleError.mockClear();
    getPolicies.mockReset();
    getPolicies.mockImplementation((ids: number[]) =>
      Promise.resolve(POLICIES.filter(({ id }) => ids.includes(id))),
    );
  });

  it.each([
    ['one role', [100], WEB_QUERY],
    [
      'a role that allows a group and denies one of its agents',
      [101],
      `{"bool":{"filter":[${WEB_QUERY}],${NOT_001_CLAUSE}}}`,
    ],
    ['a role that allows the group after denying', [102], WEB_QUERY],
    [
      'two roles, in the order of their IDs',
      [103, 1],
      `{"bool":{${NOT_001_CLAUSE}}}`,
    ],
  ])('gives the combined query of %s', async (_case, selected, query) => {
    const { container } = await renderWith(selected);

    expect(container).toHaveTextContent(query);
    expect(container).toHaveTextContent(
      'The query covers only the roles selected here.',
    );
  });

  it.each([
    ['the selected role gives access to all the agents', [1]],
    ['another selected role gives access to all the agents', [1, 100]],
  ])('shows nothing when %s', async (_case, selected) => {
    const { container } = await renderWith(selected);

    expect(getPolicies).toHaveBeenCalledTimes(1);
    expect(container).toBeEmptyDOMElement();
  });

  it.each([
    ['no role is selected', []],
    ['the selected role has no policies', [104]],
  ])('requests nothing when %s', async (_case, selected) => {
    const { container } = await renderWith(selected);

    expect(getPolicies).not.toHaveBeenCalled();
    expect(container).toBeEmptyDOMElement();
  });

  it('requests each policy once, only when the selection changes', async () => {
    const { rerender } = await renderWith([100, 101]);
    rerender(form([101, 100]));
    await flush();

    expect(getPolicies).toHaveBeenCalledTimes(1);
    expect(getPolicies).toHaveBeenCalledWith([WEB, NOT_001]);
  });

  it('ignores the response of a previous selection', async () => {
    let resolveFirst: (policies: unknown[]) => void = () => {};
    getPolicies.mockImplementationOnce(
      () =>
        new Promise(resolve => {
          resolveFirst = resolve;
        }),
    );
    const { container, rerender } = render(form([100]));
    rerender(form([1]));
    await flush();
    resolveFirst(POLICIES);
    await flush();

    expect(container).toBeEmptyDOMElement();
  });

  it('says that the policies could not be checked when the request fails', async () => {
    getPolicies.mockRejectedValue(new Error('Permission denied'));
    await renderWith([100]);

    expect(screen.getByText(UNKNOWN)).toBeInTheDocument();
    expect(mockHandleError).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'UI', store: false }),
    );
  });

  it.each([
    [
      'a policy is missing in the response',
      [101],
      () => getPolicies.mockResolvedValue([POLICIES[1]]),
    ],
    ['a selected role is not available', [100, 999], () => {}],
  ])(
    'says that the policies could not be checked, without a query, when %s',
    async (_case, selected, setup) => {
      setup();
      const { container } = await renderWith(selected);

      expect(screen.getByText(UNKNOWN)).toBeInTheDocument();
      expect(container).not.toHaveTextContent('wazuh.agent');
    },
  );
});
