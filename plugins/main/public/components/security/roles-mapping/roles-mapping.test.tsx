import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { createHashHistory } from 'history';
import NavigationService from '../../../react-services/navigation-service';
import { RolesMapping } from './roles-mapping';

type MockNode = { children?: React.ReactNode };

jest.mock('@elastic/eui', () => ({
  EuiPageContent: ({ children }: MockNode) => <div>{children}</div>,
  EuiPageContentHeader: ({ children }: MockNode) => <div>{children}</div>,
  EuiPageContentHeaderSection: ({ children }: MockNode) => (
    <div>{children}</div>
  ),
  EuiPageContentBody: ({ children }: MockNode) => <div>{children}</div>,
  EuiTitle: ({ children }: MockNode) => <div>{children}</div>,
  EuiText: ({ children }: MockNode) => <div>{children}</div>,
}));
jest.mock('./components/roles-mapping-table', () => ({
  RolesMappingTable: () => <div data-test-subj='roles-mapping-table' />,
}));
jest.mock('./components/roles-mapping-edit', () => ({
  RolesMappingEdit: () => <div />,
}));
jest.mock('./components/roles-mapping-create', () => ({
  RolesMappingCreate: ({
    userName,
    closeFlyout,
  }: {
    userName?: string;
    closeFlyout: (needRefresh: boolean) => void;
  }) => (
    <div data-test-subj='create-flyout' data-user={userName}>
      <button onClick={() => closeFlyout(false)}>close flyout</button>
    </div>
  ),
}));
let mockMissingPermissions: false | object[] = false;
jest.mock('../../common/hooks/useUserPermissions', () => ({
  useUserPermissionsRequirements: () => [mockMissingPermissions],
}));
jest.mock('../../../react-services/error-handler', () => ({
  ErrorHandler: { handle: jest.fn() },
}));
jest.mock('../../../factories/wazuh-security', () => ({
  WazuhSecurity: jest.fn().mockImplementation(() => ({
    security: { getUsers: jest.fn().mockResolvedValue([]) },
  })),
}));
jest.mock('../../common/hooks/useApiService', () => ({
  useApiService: () => [false, [], undefined],
}));
jest.mock('../../common/hooks/usePagination', () => ({
  usePagination: () => ({
    items: [],
    loading: false,
    pageIndex: 0,
    pageSize: 10,
    totalItems: 0,
    getData: jest.fn(),
    refreshCurrentPage: jest.fn(),
    onTableChange: jest.fn(),
    sorting: { sort: {} },
  }),
}));
jest.mock('../roles/services', () => ({ __esModule: true, default: {} }));
jest.mock('../rules/services', () => ({
  __esModule: true,
  default: { GetRules: jest.fn() },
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
jest.mock('../../common/hocs', () => ({
  withUserAuthorizationPrompt: () => (Component: unknown) => Component,
}));
jest.mock('../../common/permissions/button', () => ({
  WzButtonPermissions: ({ children }: MockNode) => <button>{children}</button>,
}));

beforeEach(() => {
  window.location.hash = '#/security?tab=roleMapping';
  NavigationService.getInstance(createHashHistory());
});

describe('RolesMapping', () => {
  it('shows a description saying role mappings give Wazuh roles to the users who sign in', () => {
    render(<RolesMapping />);

    expect(
      screen.getByText(
        /Give Wazuh roles to the users who sign in to the dashboard/,
      ),
    ).toBeTruthy();
  });
});

describe('RolesMapping link with userName', () => {
  const open = (query: string) => {
    window.location.hash = `#/security?tab=roleMapping${query}`;
    NavigationService.getInstance(createHashHistory());
    return render(<RolesMapping />);
  };
  const flyout = () => document.querySelector('[data-test-subj=create-flyout]');

  beforeEach(() => {
    mockMissingPermissions = false;
  });

  it.each([
    'jdoe',
    'a&b=c',
    'a#b',
    '100%',
    '%41',
    'a+b',
    'john doe',
    'josé 用户',
  ])('opens the create flyout with the user %s', name => {
    open(`&userName=${encodeURIComponent(name)}`);

    expect(flyout()?.getAttribute('data-user')).toBe(name);
  });

  it('does not open the flyout without the parameter', () => {
    open('');

    expect(flyout()).toBeNull();
  });

  it('does not open the flyout without the create permission', () => {
    mockMissingPermissions = [{ action: 'security:create' }];
    open('&userName=jdoe');

    expect(flyout()).toBeNull();
  });

  it('does not take a regular expression as a user name', () => {
    open(`&userName=${encodeURIComponent("r'.*'")}`);

    expect(flyout()).toBeNull();
  });

  it('removes the parameter on close so the flyout does not reopen', () => {
    const { unmount } = open('&userName=jdoe');

    fireEvent.click(screen.getByText('close flyout'));

    expect(flyout()).toBeNull();
    expect(window.location.hash).toBe('#/security?tab=roleMapping');
    unmount();
    render(<RolesMapping />);
    expect(flyout()).toBeNull();
  });
});
