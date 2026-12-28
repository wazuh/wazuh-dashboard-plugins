import { act, renderHook, waitFor } from '@testing-library/react';
import { fetchIntegrationByTitle } from '../welcome/home-overview/services/security-analytics.service';
import { useIntegration } from './use-integration';

jest.mock(
  '../welcome/home-overview/services/security-analytics.service',
  () => ({ fetchIntegrationByTitle: jest.fn() }),
);

describe('useIntegration', () => {
  beforeEach(() => jest.clearAllMocks());

  it('returns the integration once it loads', async () => {
    const integration = { id: '1', space: 'standard', enabled: false };
    (fetchIntegrationByTitle as jest.Mock).mockResolvedValue(integration);

    const { result } = renderHook(() => useIntegration('aws'));

    expect(result.current).toBeUndefined();
    await waitFor(() => expect(result.current).toEqual(integration));
    expect(fetchIntegrationByTitle).toHaveBeenCalledWith('aws', undefined);
  });

  it('is undefined when the request fails', async () => {
    (fetchIntegrationByTitle as jest.Mock).mockRejectedValue(new Error('x'));

    const { result } = renderHook(() => useIntegration('aws', 'aws'));
    await act(async () => {
      await Promise.resolve();
    });

    expect(fetchIntegrationByTitle).toHaveBeenCalledWith('aws', 'aws');
    expect(result.current).toBeUndefined();
  });
});
