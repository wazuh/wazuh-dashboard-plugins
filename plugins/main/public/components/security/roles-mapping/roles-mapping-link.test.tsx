import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { createHashHistory } from 'history';
import NavigationService from '../../../react-services/navigation-service';
import { RolesMapping } from './roles-mapping';

// Unlike roles-mapping.test.tsx, the create flyout, its combo boxes and the
// roles loading are the real ones.
jest.mock('./components/roles-mapping-table', () => ({
  RolesMappingTable: () => null,
}));
jest.mock('./components/roles-mapping-edit', () => ({
  RolesMappingEdit: () => null,
}));
jest.mock('./components/rule-editor', () => ({
  RuleEditor: ({ initialRule }: { initialRule: object }) => {
    // Like the real one, it reads the initial rule only on mount
    const [rule] = jest.requireActual('react').useState(initialRule);
    return <div data-test-subj='initial-rule'>{JSON.stringify(rule)}</div>;
  },
}));
jest.mock('../roles/services', () => ({
  __esModule: true,
  default: {
    GetRoles: jest.fn().mockResolvedValue([{ id: 1, name: 'administrator' }]),
  },
}));
jest.mock('../rules/services', () => ({
  __esModule: true,
  default: { GetRules: jest.fn().mockResolvedValue({ total: 0, rules: [] }) },
}));
jest.mock('../../../factories/wazuh-security', () => ({
  WazuhSecurity: jest.fn().mockImplementation(() => ({
    security: { getUsers: jest.fn().mockResolvedValue([]) },
  })),
}));
jest.mock('../../../react-services/error-handler', () => ({
  ErrorHandler: { handle: jest.fn(), info: jest.fn() },
}));
jest.mock('../../../react-services/common-services', () => ({
  getErrorOrchestrator: () => ({ handleError: jest.fn() }),
}));
jest.mock('../../../kibana-services', () => ({
  getWazuhCorePlugin: () => ({
    dashboardSecurity: {
      fetchAuthContextFields: jest.fn().mockResolvedValue(['user_name']),
    },
  }),
}));
jest.mock('react-redux', () => ({
  useSelector: () => 'OpenSearch Dashboards Security',
}));
jest.mock('../../common/hooks/useUserPermissions', () => ({
  useUserPermissionsRequirements: () => [false],
}));
jest.mock('../../common/hocs', () => ({
  withUserAuthorizationPrompt: () => (Component: unknown) => Component,
}));
jest.mock('../../common/permissions/button', () => ({
  WzButtonPermissions: () => null,
}));
jest.mock('../../common/flyouts', () => ({
  WzFlyout: ({ children }: { children?: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

const initialRule = () =>
  document.querySelector('[data-test-subj=initial-rule]')?.textContent;

describe('RolesMapping link with the create flyout', () => {
  const history = () => NavigationService.getInstance().getHistory();

  beforeEach(() => {
    window.location.hash = '#/security?tab=roleMapping&userName=jdoe';
    NavigationService.getInstance(createHashHistory());
  });

  it('opens once the roles are loaded', async () => {
    render(<RolesMapping />);

    expect(await screen.findByText('Create new role mapping')).toBeTruthy();
    expect(initialRule()).toContain('jdoe');
  });

  it('selects the new user when the link changes while it is open', async () => {
    render(<RolesMapping />);
    await screen.findByText('Create new role mapping');

    act(() => history().push('/security?tab=roleMapping&userName=alice'));

    expect(initialRule()).toContain('alice');
  });
});
