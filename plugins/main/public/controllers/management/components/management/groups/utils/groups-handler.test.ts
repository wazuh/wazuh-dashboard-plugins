import GroupsHandler from './groups-handler';

const mockApiReq = jest.fn();
const mockHandleError = jest.fn();

jest.mock('../../../../../../react-services/wz-request', () => ({
  WzRequest: {
    apiReq: (...args: unknown[]) => mockApiReq(...args),
  },
}));

jest.mock('../../../../../../react-services/common-services', () => ({
  getErrorOrchestrator: () => ({ handleError: mockHandleError }),
}));

describe('GroupsHandler.deleteGroup', () => {
  beforeEach(() => {
    mockApiReq.mockReset();
    mockHandleError.mockReset();
  });

  it('deletes the group by name', async () => {
    const response = { data: { error: 0 } };
    mockApiReq.mockResolvedValue(response);

    await expect(GroupsHandler.deleteGroup('e2e-test')).resolves.toBe(response);
    expect(mockApiReq).toHaveBeenCalledWith('DELETE', '/groups', {
      params: { groups_list: 'e2e-test' },
    });
  });

  it('rejects with the request error so the caller does not report success', async () => {
    const error = new Error('Request failed with status code 503');
    mockApiReq.mockRejectedValue(error);

    await expect(GroupsHandler.deleteGroup('e2e-test')).rejects.toBe(error);
    expect(mockHandleError).not.toHaveBeenCalled();
  });
});
