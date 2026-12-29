/* eslint-disable camelcase -- requests and responses of the API use snake_case */
import GetPoliciesByIdsService from './get-policies-by-ids.service';
import { WzRequest } from '../../../../react-services/wz-request';

jest.mock('../../../../react-services/wz-request', () => ({
  WzRequest: { apiReq: jest.fn() },
}));

const apiReq = WzRequest.apiReq as jest.Mock;

describe('GetPoliciesByIdsService', () => {
  it('requests only the given policies and returns them', async () => {
    const items = [{ id: 1 }, { id: 100 }];
    apiReq.mockResolvedValue({ data: { data: { affected_items: items } } });

    expect(await GetPoliciesByIdsService([1, 100])).toEqual(items);
    expect(apiReq).toHaveBeenCalledWith('GET', '/security/policies', {
      params: { policy_ids: '1,100', limit: 2 },
    });
  });
});
