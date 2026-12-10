import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { WzGroupsOverview } from './groups-overview';

const mockDeleteGroup = jest.fn();
const mockToastAdd = jest.fn();
const mockHandleError = jest.fn();
const mockTableReloads: number[] = [];

jest.mock('./utils/groups-handler', () => ({
  __esModule: true,
  default: { deleteGroup: (name: string) => mockDeleteGroup(name) },
}));

jest.mock('./utils/group-configuration', () => ({
  getGroupConfigurationFile: jest.fn(),
}));

jest.mock('../../../../../kibana-services', () => ({
  getToasts: () => ({ add: mockToastAdd }),
}));

jest.mock('../../../../../react-services/common-services', () => ({
  getErrorOrchestrator: () => ({ handleError: mockHandleError }),
}));

jest.mock('../../../../../react-services', () => ({
  WzRequest: { apiReq: jest.fn() },
  WzUserPermissions: { checkMissingUserPermissions: () => false },
}));

jest.mock('../../../../../react-services/navigation-service', () => ({
  getInstance: () => ({ updateAndNavigateSearchParams: jest.fn() }),
}));

jest.mock('../../../../../components/common/hocs', () => ({
  withUserAuthorizationPrompt: () => (component: unknown) => component,
  withUserPermissions: (component: unknown) => component,
}));

jest.mock(
  '../../../../../components/management/groups/add-new-group-button',
  () => ({
    AddNewGroupButton: () => null,
  }),
);

jest.mock('../../../../../components/common/permissions/button', () => ({
  WzButtonPermissions: () => null,
}));

jest.mock('../../../../../components/common/tables', () => ({
  TableWzAPI: ({ reload }: { reload: number }) => {
    mockTableReloads.push(reload);
    return null;
  },
}));

const renderDeleteModal = () =>
  render(
    <WzGroupsOverview
      state={{ showModal: true, itemList: [{ name: 'e2e-test' }] }}
      updateShowModal={jest.fn()}
      updateListItemsForRemove={jest.fn()}
      updateGroupDetail={jest.fn()}
      updateFileContent={jest.fn()}
      userPermissions={[]}
    />,
  );

const confirmDelete = async () => {
  await act(async () => {
    fireEvent.click(screen.getByText('Delete'));
  });
};

describe('WzGroupsOverview delete', () => {
  beforeEach(() => {
    mockDeleteGroup.mockReset();
    mockToastAdd.mockReset();
    mockHandleError.mockReset();
    mockTableReloads.length = 0;
    let now = 0;
    jest.spyOn(Date, 'now').mockImplementation(() => ++now);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('shows only the success toast and reloads the table when the group is deleted', async () => {
    mockDeleteGroup.mockResolvedValue({ data: { error: 0 } });
    renderDeleteModal();

    await confirmDelete();

    expect(mockDeleteGroup).toHaveBeenCalledWith('e2e-test');
    expect(mockToastAdd).toHaveBeenCalledTimes(1);
    expect(mockToastAdd).toHaveBeenCalledWith(
      expect.objectContaining({ color: 'success' }),
    );
    expect(mockHandleError).not.toHaveBeenCalled();
    expect(new Set(mockTableReloads).size).toBe(2);
  });

  it('shows only the error and reloads the table when the delete fails', async () => {
    const error = new Error('Request failed with status code 503');
    mockDeleteGroup.mockRejectedValue(error);
    renderDeleteModal();

    await confirmDelete();

    expect(mockToastAdd).not.toHaveBeenCalled();
    expect(mockHandleError).toHaveBeenCalledTimes(1);
    expect(mockHandleError).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({
          error,
          message: 'Request failed with status code 503',
          title: 'Could not delete the e2e-test group',
        }),
      }),
    );
    expect(new Set(mockTableReloads).size).toBe(2);
  });

  it('says the outcome is unknown when the delete times out', async () => {
    const error = Object.assign(new Error('timeout of 20000ms exceeded'), {
      code: 'ECONNABORTED',
    });
    mockDeleteGroup.mockRejectedValue(error);
    renderDeleteModal();

    await confirmDelete();

    expect(mockToastAdd).not.toHaveBeenCalled();
    expect(mockHandleError).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({
          title: 'Deleting the e2e-test group timed out',
          message:
            'The server may still delete it. Refresh the table to check.',
        }),
      }),
    );
    expect(new Set(mockTableReloads).size).toBe(2);
  });
});
