import { getHttp } from '../../../../../kibana-services';
import {
  fetchDecodersCount,
  fetchDetectorsCount,
  fetchFiltersCount,
  fetchIntegrationByTitle,
  fetchIntegrationsCount,
  fetchKvdbsCount,
  fetchRulesCount,
  isIndexUnclassifiedEventsOn,
  SECURITY_ANALYTICS_ROUTES,
} from './security-analytics.service';
import { ErrorDataSourceNotFound } from '../../../../../utils/errors';

jest.mock('../../../../../kibana-services', () => ({
  getHttp: jest.fn(),
}));

const asMock = (fn: unknown) => fn as jest.Mock;

const SPACES_AND_ENABLED = {
  bool: {
    filter: [
      { terms: { 'space.name': ['standard', 'custom'] } },
      { term: { 'document.enabled': true } },
    ],
  },
};

const ok = (response: unknown) => ({ ok: true, response });

const integrationsHits = (...documents: Record<string, string[]>[]) =>
  ok({
    hits: { hits: documents.map(document => ({ _source: { document } })) },
  });

const CHILDREN_REQUEST = {
  size: 10000,
  _source: ['document.decoders', 'document.rules', 'document.kvdbs'],
  query: SPACES_AND_ENABLED,
};

const withIds = (query: unknown, ids: string[]) => ({
  bool: { filter: [query, { terms: { 'document.id': ids } }] },
});

/** Answers the integrations request with `children`, the rest with `counts`. */
function mockRoutes(children: unknown, ...counts: unknown[]): jest.Mock {
  const post = jest.fn((route: string) =>
    Promise.resolve(
      route === SECURITY_ANALYTICS_ROUTES.integrationsSearch
        ? children
        : counts.shift(),
    ),
  );
  asMock(getHttp).mockReturnValue({ post });
  return post;
}

const countCalls = (post: jest.Mock) =>
  post.mock.calls.filter(
    ([route]) => route !== SECURITY_ANALYTICS_ROUTES.integrationsSearch,
  );

describe('fetchRulesCount', () => {
  it('sums the enabled rules of enabled integrations, standard + custom', async () => {
    const post = mockRoutes(
      integrationsHits({ rules: ['r1', 'r2'] }, { rules: ['r2', 'r3'] }),
      ok({ hits: { total: { value: 2 } } }),
      ok({ hits: { total: { value: 1 } } }),
    );

    expect(await fetchRulesCount()).toBe(3);
    const [integrationsRoute, integrationsOpts] = post.mock.calls[0];
    expect(integrationsRoute).toBe(
      SECURITY_ANALYTICS_ROUTES.integrationsSearch,
    );
    expect(JSON.parse(integrationsOpts.body)).toEqual(CHILDREN_REQUEST);
    const [[route, standardOpts], [, customOpts]] = countCalls(post);
    expect(route).toBe(SECURITY_ANALYTICS_ROUTES.rulesSearch);
    expect(standardOpts.query).toEqual({ prePackaged: true });
    expect(customOpts.query).toEqual({ prePackaged: false });
    // Deduplicated ids; the space comes from prePackaged.
    const body = {
      size: 0,
      query: withIds({ term: { 'document.enabled': true } }, [
        'r1',
        'r2',
        'r3',
      ]),
    };
    expect(JSON.parse(standardOpts.body)).toEqual(body);
    expect(JSON.parse(customOpts.body)).toEqual(body);
  });

  it('is 0 without a request when no enabled integration lists rules', async () => {
    const post = mockRoutes(integrationsHits({ decoders: ['d1'] }));

    expect(await fetchRulesCount()).toBe(0);
    expect(countCalls(post)).toHaveLength(0);
  });

  it('rethrows error', async () => {
    const post = jest.fn().mockRejectedValue({ statusCode: 404 });
    asMock(getHttp).mockReturnValue({ post });

    await expect(fetchRulesCount()).rejects.toMatchObject({ statusCode: 404 });
  });

  it('treats an in-envelope ok:false as a real query failure', async () => {
    const post = jest.fn().mockResolvedValue({ ok: false, error: 'boom' });
    asMock(getHttp).mockReturnValue({ post });

    await expect(fetchRulesCount()).rejects.toThrow('boom');
  });

  it('treats "no handler found for uri" as capability-absent (cluster plugin lacks the endpoint)', async () => {
    const post = jest.fn().mockResolvedValue({
      ok: false,
      error:
        'no handler found for uri [/_plugins/_security_analytics/rules/_search] and method [POST]',
    });
    asMock(getHttp).mockReturnValue({ post });

    await expect(fetchRulesCount()).rejects.toBeInstanceOf(
      ErrorDataSourceNotFound,
    );
  });
});

describe('fetchDecodersCount', () => {
  it('counts the enabled decoders of enabled integrations, reading response.total', async () => {
    const post = mockRoutes(
      integrationsHits({ decoders: ['d1', 'd2'] }),
      ok({ total: 2, items: [] }),
    );

    expect(await fetchDecodersCount()).toBe(2);
    const [[route, options]] = countCalls(post);
    expect(route).toBe(SECURITY_ANALYTICS_ROUTES.decodersSearch);
    expect(JSON.parse(options.body)).toEqual({
      size: 0,
      query: withIds(SPACES_AND_ENABLED, ['d1', 'd2']),
    });
  });

  it('is 0 without a request when no enabled integration lists decoders', async () => {
    const post = mockRoutes(integrationsHits());

    expect(await fetchDecodersCount()).toBe(0);
    expect(countCalls(post)).toHaveLength(0);
  });
});

describe('integration children request', () => {
  it('is shared by the counts that load together', async () => {
    const post = mockRoutes(
      integrationsHits({ decoders: ['d1'], rules: ['r1'], kvdbs: ['k1'] }),
      ok({ total: 1, items: [] }),
      ok({ hits: { total: 1 } }),
      ok({ hits: { total: 1 } }),
      ok({ hits: { total: 0 } }),
    );

    expect(
      await Promise.all([
        fetchDecodersCount(),
        fetchKvdbsCount(),
        fetchRulesCount(),
      ]),
    ).toEqual([1, 1, 1]);
    const integrationCalls = post.mock.calls.filter(
      ([route]) => route === SECURITY_ANALYTICS_ROUTES.integrationsSearch,
    );
    expect(integrationCalls).toHaveLength(1);
  });

  it('is sent again on the next load', async () => {
    const post = mockRoutes(
      integrationsHits({ decoders: ['d1'] }),
      ok({ total: 1, items: [] }),
      ok({ total: 1, items: [] }),
    );

    await fetchDecodersCount();
    await fetchDecodersCount();
    const integrationCalls = post.mock.calls.filter(
      ([route]) => route === SECURITY_ANALYTICS_ROUTES.integrationsSearch,
    );
    expect(integrationCalls).toHaveLength(2);
  });

  it('fails the counts when it fails, and is retried next time', async () => {
    const post = mockRoutes({ ok: false, error: 'boom' });

    await expect(fetchKvdbsCount()).rejects.toThrow('boom');
    post.mockResolvedValue(integrationsHits());
    expect(await fetchKvdbsCount()).toBe(0);
  });
});

describe('fetchIntegrationsCount', () => {
  it('counts enabled integrations across both spaces, reading hits.total', async () => {
    const post = jest.fn().mockResolvedValue({
      ok: true,
      response: { hits: { total: 14 } },
    });
    asMock(getHttp).mockReturnValue({ post });

    expect(await fetchIntegrationsCount()).toBe(14);
    const [, options] = post.mock.calls[0];
    expect(JSON.parse(options.body)).toEqual({
      size: 0,
      query: SPACES_AND_ENABLED,
    });
  });
});

describe('fetchIntegrationByTitle', () => {
  const hit = (
    id: string | undefined,
    space: string,
    enabled?: boolean,
    title = 'aws',
  ) => ({
    _source: {
      document: { id, enabled, metadata: { title } },
      space: { name: space },
    },
  });
  const mockHits = (...hits: unknown[]) => {
    const post = jest.fn().mockResolvedValue(ok({ hits: { hits } }));
    asMock(getHttp).mockReturnValue({ post });
    return post;
  };

  it('searches the title in both spaces, whether it is enabled or not', async () => {
    const post = mockHits(hit('1', 'standard', false));

    expect(await fetchIntegrationByTitle('aws')).toEqual({
      id: '1',
      space: 'standard',
      enabled: false,
    });
    const [route, options] = post.mock.calls[0];
    expect(route).toBe(SECURITY_ANALYTICS_ROUTES.integrationsSearch);
    expect(JSON.parse(options.body).query).toEqual({
      bool: {
        filter: [
          { terms: { 'space.name': ['standard', 'custom'] } },
          { term: { 'document.metadata.title': 'aws' } },
        ],
      },
    });
  });

  it('returns the enabled one when it is in both spaces', async () => {
    mockHits(hit('1', 'standard', false), hit('2', 'custom', true));

    expect(await fetchIntegrationByTitle('aws')).toEqual({
      id: '2',
      space: 'custom',
      enabled: true,
    });
  });

  it('returns the one of the standard space when both are disabled', async () => {
    mockHits(hit('2', 'custom', false), hit('1', 'standard', false));

    expect(await fetchIntegrationByTitle('aws')).toEqual({
      id: '1',
      space: 'standard',
      enabled: false,
    });
  });

  it.each([
    ['enabled', hit('1', 'standard')],
    ['id', hit(undefined, 'standard', false)],
  ])('returns nothing when the document has no %s', async (_, incomplete) => {
    mockHits(incomplete);

    expect(await fetchIntegrationByTitle('aws')).toBeUndefined();
  });

  describe('with a title prefix', () => {
    it('searches the integrations whose title starts like that', async () => {
      const post = mockHits(
        hit('2', 'standard', false, 'aws-fargate'),
        hit('1', 'standard', false),
      );

      expect(await fetchIntegrationByTitle('aws', 'aws')).toEqual({
        id: '1',
        space: 'standard',
        enabled: false,
      });
      expect(
        JSON.parse(post.mock.calls[0][1].body).query.bool.filter,
      ).toContainEqual({ prefix: { 'document.metadata.title': 'aws' } });
    });

    it('returns another one when it is the only enabled', async () => {
      mockHits(
        hit('1', 'standard', false),
        hit('2', 'custom', true, 'aws-custom'),
      );

      expect(await fetchIntegrationByTitle('aws', 'aws')).toEqual({
        id: '2',
        space: 'custom',
        enabled: true,
      });
    });

    it('returns the one with the title when it is enabled', async () => {
      mockHits(
        hit('2', 'standard', true, 'aws-fargate'),
        hit('1', 'standard', true),
      );

      expect(await fetchIntegrationByTitle('aws', 'aws')).toEqual({
        id: '1',
        space: 'standard',
        enabled: true,
      });
    });
  });

  it('returns nothing when no integration has that title', async () => {
    mockHits();

    expect(await fetchIntegrationByTitle('aws')).toBeUndefined();
  });

  it('throws when the request is refused', async () => {
    asMock(getHttp).mockReturnValue({
      post: jest.fn().mockResolvedValue({ ok: false, error: 'no permissions' }),
    });

    await expect(fetchIntegrationByTitle('aws')).rejects.toThrow(
      'no permissions',
    );
  });
});

describe('fetchDetectorsCount', () => {
  it('sends size:0 with an explicit match_all query and reads hits.total', async () => {
    const post = jest.fn().mockResolvedValue({
      ok: true,
      response: { hits: { total: { value: 9 } } },
    });
    asMock(getHttp).mockReturnValue({ post });

    expect(await fetchDetectorsCount()).toBe(9);
    const [, options] = post.mock.calls[0];
    expect(JSON.parse(options.body)).toEqual({
      size: 0,
      query: { match_all: {} },
    });
  });
});

describe('fetchKvdbsCount', () => {
  it('counts the enabled KVDBs of enabled integrations, reading hits.total', async () => {
    const post = mockRoutes(
      integrationsHits({ kvdbs: ['k1'] }, { kvdbs: ['k2'] }),
      ok({ hits: { total: { value: 2 } } }),
    );

    expect(await fetchKvdbsCount()).toBe(2);
    const [[route, options]] = countCalls(post);
    expect(route).toBe(SECURITY_ANALYTICS_ROUTES.kvdbsSearch);
    expect(JSON.parse(options.body)).toEqual({
      size: 0,
      query: withIds(SPACES_AND_ENABLED, ['k1', 'k2']),
    });
  });
});

describe('fetchFiltersCount', () => {
  it('counts enabled filters across both spaces, reading hits.total', async () => {
    const post = jest.fn().mockResolvedValue({
      ok: true,
      response: { hits: { total: { value: 3 } } },
    });
    asMock(getHttp).mockReturnValue({ post });

    expect(await fetchFiltersCount()).toBe(3);
    const [route, options] = post.mock.calls[0];
    expect(route).toBe(SECURITY_ANALYTICS_ROUTES.filtersSearch);
    expect(JSON.parse(options.body)).toEqual({
      size: 0,
      query: SPACES_AND_ENABLED,
    });
  });
});

describe('isIndexUnclassifiedEventsOn', () => {
  it.each([
    [1, true],
    [0, false],
  ])('with %s matching policies returns %s', async (total, expected) => {
    const post = jest.fn().mockResolvedValue(ok({ total, items: [] }));
    asMock(getHttp).mockReturnValue({ post });

    await expect(isIndexUnclassifiedEventsOn()).resolves.toBe(expected);

    const [route, { body, query }] = post.mock.calls[0];
    expect(route).toBe(SECURITY_ANALYTICS_ROUTES.policiesSearch);
    expect(query).toEqual({ space: 'standard' });
    expect(JSON.parse(body).query.bool.filter).toEqual([
      { term: { 'document.enabled': true } },
      { term: { 'document.index_unclassified_events': true } },
    ]);
  });

  it('rejects when the policies cannot be read', async () => {
    asMock(getHttp).mockReturnValue({
      post: jest.fn().mockResolvedValue({ ok: false, error: 'forbidden' }),
    });

    await expect(isIndexUnclassifiedEventsOn()).rejects.toThrow('forbidden');
  });
});
