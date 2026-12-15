import { getHttp } from '../../../kibana-services';
import { fetchDetectionContentCounts } from './cti-explorer-api';

jest.mock('../../../kibana-services', () => ({
  getHttp: jest.fn(),
}));

const FEED_SPACE = { term: { 'space.name': 'standard' } };

const bodyOf = (post: jest.Mock, route: string) => {
  const call = post.mock.calls.find(([url]) => url.includes(route));
  return JSON.parse(call[1].body);
};

describe('fetchDetectionContentCounts', () => {
  it('sends the standard space filter under query for every content type', async () => {
    const post = jest
      .fn()
      .mockImplementation((route: string) =>
        Promise.resolve(
          route.includes('/decoders/')
            ? { ok: true, response: { total: 510 } }
            : { ok: true, response: { hits: { total: { value: 135 } } } },
        ),
      );
    (getHttp as jest.Mock).mockReturnValue({ post });

    expect(await fetchDetectionContentCounts()).toEqual({
      rules: 135,
      decoders: 510,
      integrations: 135,
      kvdbs: 135,
    });
    expect(bodyOf(post, '/integrations/_search')).toEqual({
      size: 0,
      query: FEED_SPACE,
    });
    expect(bodyOf(post, '/decoders/_search')).toEqual({
      size: 0,
      query: FEED_SPACE,
    });
    expect(bodyOf(post, '/kvdbs/_search')).toEqual({
      size: 0,
      query: FEED_SPACE,
    });
  });

  it('blanks only the count that fails', async () => {
    const post = jest
      .fn()
      .mockImplementation((route: string) =>
        route.includes('/integrations/')
          ? Promise.reject(new Error('Forbidden'))
          : Promise.resolve({ ok: true, response: { hits: { total: 3 } } }),
      );
    (getHttp as jest.Mock).mockReturnValue({ post });

    const counts = await fetchDetectionContentCounts();
    expect(counts.integrations).toBeNull();
    expect(counts.rules).toBe(3);
  });
});
