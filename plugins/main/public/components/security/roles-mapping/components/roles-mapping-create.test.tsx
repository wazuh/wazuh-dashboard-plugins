import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { RolesMappingCreate } from './roles-mapping-create';
import RulesServices from '../../rules/services';

jest.mock('../../../common/permissions/button', () => ({
  WzButtonPermissions: ({
    children,
    onClick,
  }: {
    children?: React.ReactNode;
    onClick?: () => void;
  }) => <button onClick={onClick}>{children}</button>,
}));
jest.mock('../../../common/flyouts', () => ({
  WzFlyout: ({
    children,
    onClose,
  }: {
    children?: React.ReactNode;
    onClose: () => void;
  }) => (
    <div>
      <button onClick={onClose}>close flyout</button>
      {children}
    </div>
  ),
}));
jest.mock('../../rules/services', () => ({
  __esModule: true,
  default: { CreateRule: jest.fn().mockResolvedValue({ id: 1 }) },
}));
jest.mock('../../roles/services', () => ({ __esModule: true, default: {} }));
jest.mock('../../../../react-services/error-handler', () => ({
  ErrorHandler: { info: jest.fn() },
}));
jest.mock('../../../../react-services/common-services', () => ({
  getErrorOrchestrator: () => ({ handleError: jest.fn() }),
}));

const renderFlyout = (internalUsers: { user: string }[] = []) => {
  const closeFlyout = jest.fn();
  render(
    <RolesMappingCreate
      closeFlyout={closeFlyout}
      rolesEquivalences={{}}
      roles={undefined}
      internalUsers={internalUsers}
      onSave={jest.fn()}
      currentPlatform='OpenSearch Dashboards Security'
      userFields={['user_name']}
      userName='jdoe'
    />,
  );
  return closeFlyout;
};

describe('RolesMappingCreate with a preselected user', () => {
  beforeEach(() => jest.clearAllMocks());

  it.each([
    ['the list is empty', []],
    ['the list does not have the user', [{ user: 'admin' }]],
    ['the list has the user', [{ user: 'jdoe' }]],
  ])('selects the user when %s, without saving', (_, internalUsers) => {
    renderFlyout(internalUsers);

    expect(screen.getByText('jdoe')).toBeTruthy();
    expect(RulesServices.CreateRule).not.toHaveBeenCalled();
  });

  it('closes without asking when nothing was changed', () => {
    const closeFlyout = renderFlyout();

    fireEvent.click(screen.getByText('close flyout'));

    expect(closeFlyout).toHaveBeenCalledWith(false);
    expect(screen.queryByText('Unsubmitted changes')).toBeNull();
  });

  it('saves the rule of the selected user when clicking save', () => {
    renderFlyout();

    fireEvent.click(screen.getByText('Save role mapping'));

    expect(RulesServices.CreateRule).toHaveBeenCalledWith({
      name: '',
      rule: { FIND: { ['user_name']: 'jdoe' } },
    });
  });
});
