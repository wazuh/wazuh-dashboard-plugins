import { WzRequest } from '../../../react-services/wz-request';
import {
  getDisconnectedAgentsByReason,
  mapDisconnectedAgentsByReason,
} from './get-disconnected-agents-by-reason';

jest.mock('../../../react-services/wz-request', () => ({
  WzRequest: {
    apiReq: jest.fn(),
  },
}));

/* eslint-disable camelcase */
describe('mapDisconnectedAgentsByReason', () => {
  it('orders the reasons, groups unknown codes and drops empty ones', () => {
    expect(
      mapDisconnectedAgentsByReason([
        { status_code: 6, count: 2 },
        { status_code: 0, count: 1 },
        { status_code: 3, count: 4 },
        { status_code: 9, count: 1 },
        { count: 1 },
        { status_code: 4, count: 0 },
      ]),
    ).toEqual([
      { reason: 3, count: 4 },
      { reason: 6, count: 2 },
      { reason: 'other', count: 3 },
    ]);
  });

  it('returns no reasons without items', () => {
    expect(mapDisconnectedAgentsByReason([])).toEqual([]);
  });
});

describe('getDisconnectedAgentsByReason', () => {
  beforeEach(() => jest.clearAllMocks());

  it('requests the distinct status codes of the disconnected agents', async () => {
    (WzRequest.apiReq as jest.Mock).mockResolvedValue({
      data: {
        data: {
          affected_items: [
            { status_code: 4, count: 5 },
            { status_code: 1, count: 1 },
          ],
        },
      },
    });

    await expect(getDisconnectedAgentsByReason()).resolves.toEqual([
      { reason: 1, count: 1 },
      { reason: 4, count: 5 },
    ]);
    expect(WzRequest.apiReq).toHaveBeenCalledWith(
      'GET',
      '/agents/stats/distinct',
      {
        params: { fields: 'status_code', q: 'status=disconnected' },
      },
    );
  });

  it('returns null when the request fails', async () => {
    (WzRequest.apiReq as jest.Mock).mockRejectedValue(new Error('Forbidden'));

    await expect(getDisconnectedAgentsByReason()).resolves.toBeNull();
  });

  it('returns null on an unexpected response', async () => {
    (WzRequest.apiReq as jest.Mock).mockResolvedValue({ data: {} });

    await expect(getDisconnectedAgentsByReason()).resolves.toBeNull();
  });
});
/* eslint-enable camelcase */
