import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { EditUser } from './edit-user';
import UsersServices from '../services';
import { ErrorHandler } from '../../../../react-services/error-handler';
import { getErrorOrchestrator } from '../../../../react-services/common-services';

type MockNode = { children?: React.ReactNode };

jest.mock('../services', () => ({
  __esModule: true,
  default: {
    UpdateUser: jest.fn(),
    UpdateAllowRunAs: jest.fn(),
    AddUserRoles: jest.fn(),
    RemoveUserRoles: jest.fn(),
  },
}));
jest.mock('../../roles/services', () => ({
  __esModule: true,
  default: { GetRoles: jest.fn() },
}));
jest.mock('../../../common/hooks/useApiService', () => ({
  useApiService: () => [false, [], null],
}));
jest.mock('../../../common/hooks/useDebouncedEffect', () => ({
  useDebouncedEffect: (
    effect: () => void,
    _delay: number,
    deps: React.DependencyList,
  ) => jest.requireActual('react').useEffect(effect, deps),
}));
jest.mock('../../../common/permissions/button', () => ({
  WzButtonPermissions: ({
    buttonType,
    children,
    onClick,
    onChange,
  }: MockNode & {
    buttonType?: string;
    onClick: () => void;
    onChange: (event: unknown) => void;
  }) =>
    buttonType === 'switch' ? (
      <input
        type='checkbox'
        aria-label='Allow run as'
        onChange={event => onChange(event)}
      />
    ) : (
      <button onClick={onClick}>{children}</button>
    ),
}));
jest.mock('../../../common/flyouts', () => ({
  WzFlyout: ({ children }: MockNode) => <div>{children}</div>,
}));
jest.mock('../../../../react-services/wz-api-utils', () => ({
  WzAPIUtils: { isReservedID: () => false },
}));
jest.mock('../../../../react-services/error-handler', () => ({
  ErrorHandler: { info: jest.fn(), warning: jest.fn() },
}));
jest.mock('../../../../react-services/common-services', () => {
  const handleError = jest.fn();
  return { getErrorOrchestrator: () => ({ handleError }) };
});

const PASSWORD = 'Qa5rDw1234C3!';
// Field names as the server API returns them.
// eslint-disable-next-line camelcase
const USER = { id: 101, username: 'qa', roles: [], allow_run_as: false };

const applyNewPassword = ({ toggleRunAs = false } = {}) => {
  const closeFlyout = jest.fn();
  render(
    <EditUser currentUser={USER} closeFlyout={closeFlyout} rolesObject={{}} />,
  );
  fireEvent.change(screen.getByPlaceholderText('Password'), {
    target: { value: PASSWORD },
  });
  fireEvent.change(screen.getByPlaceholderText('Confirm Password'), {
    target: { value: PASSWORD },
  });
  if (toggleRunAs) {
    fireEvent.click(screen.getByLabelText('Allow run as'));
  }
  fireEvent.click(screen.getByText('Apply'));
  return closeFlyout;
};

describe('EditUser', () => {
  beforeEach(() => jest.clearAllMocks());

  it('keeps the flyout open and shows the error when the API refuses the change', async () => {
    (UsersServices.UpdateUser as jest.Mock).mockRejectedValue(
      new Error('Insecure user password provided'),
    );

    const closeFlyout = applyNewPassword();

    await waitFor(() =>
      expect(getErrorOrchestrator().handleError).toHaveBeenCalled(),
    );
    expect(ErrorHandler.info).not.toHaveBeenCalled();
    expect(closeFlyout).not.toHaveBeenCalled();
  });

  it('reports success and closes the flyout when the API accepts the change', async () => {
    (UsersServices.UpdateUser as jest.Mock).mockResolvedValue({});

    const closeFlyout = applyNewPassword();

    await waitFor(() => expect(closeFlyout).toHaveBeenCalledWith(true));
    expect(UsersServices.UpdateUser).toHaveBeenCalledWith(101, {
      password: PASSWORD,
    });
    expect(getErrorOrchestrator().handleError).not.toHaveBeenCalled();
  });

  it('reports every refused change and keeps the flyout open when nothing was applied', async () => {
    (UsersServices.UpdateUser as jest.Mock).mockRejectedValue(
      new Error('Insecure user password provided'),
    );
    (UsersServices.UpdateAllowRunAs as jest.Mock).mockRejectedValue(
      new Error('Permission denied'),
    );

    const closeFlyout = applyNewPassword({ toggleRunAs: true });

    await waitFor(() =>
      expect(getErrorOrchestrator().handleError).toHaveBeenCalledTimes(2),
    );
    expect(ErrorHandler.info).not.toHaveBeenCalled();
    expect(closeFlyout).not.toHaveBeenCalled();
  });

  it('reports the refused change and refreshes the table when another change was applied', async () => {
    (UsersServices.UpdateUser as jest.Mock).mockResolvedValue({});
    (UsersServices.UpdateAllowRunAs as jest.Mock).mockRejectedValue(
      new Error('Permission denied'),
    );

    const closeFlyout = applyNewPassword({ toggleRunAs: true });

    await waitFor(() => expect(closeFlyout).toHaveBeenCalledWith(true));
    expect(UsersServices.UpdateAllowRunAs).toHaveBeenCalledWith(101, true);
    expect(getErrorOrchestrator().handleError).toHaveBeenCalledTimes(1);
    expect(ErrorHandler.info).not.toHaveBeenCalled();
  });
});
