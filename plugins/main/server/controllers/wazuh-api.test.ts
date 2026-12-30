import type {
  OpenSearchDashboardsRequest,
  OpenSearchDashboardsResponseFactory,
  RequestHandlerContext,
} from 'src/core/server';
import { WazuhApiCtrl } from './wazuh-api';

const AGENT_WITH_FORMULA_OS_NAME = {
  id: '001',
  status: 'active',
  name: 'agent-1',
  ip: '172.16.0.2',
  group: ['default'],
  manager: 'wazuh-manager',
  dateAdd: '2026-01-01T00:00:00Z',
  version: 'Wazuh v5.0.0',
  lastKeepAlive: '2026-01-01T00:01:00Z',
  os: {
    arch: 'x86_64',
    build: '1',
    codename: 'jammy',
    major: '22',
    minor: '04',
    name: '=1+1',
    platform: 'ubuntu',
    uname: 'Linux',
    version: '22.04',
  },
};

const makeContext = (
  affectedItems: Record<string, unknown>[],
  uiSettings: Record<string, unknown>,
) => {
  const request = jest.fn().mockResolvedValue({
    data: {
      data: {
        /* eslint-disable camelcase -- Wazuh Server API response field names */
        total_affected_items: affectedItems.length,
        affected_items: affectedItems,
        /* eslint-enable camelcase */
      },
    },
  });

  return {
    context: {
      core: {
        uiSettings: {
          client: {
            get: jest.fn((key: string) => Promise.resolve(uiSettings[key])),
          },
        },
      },
      wazuh: {
        logger: { debug: jest.fn(), error: jest.fn() },
        api: { client: { asCurrentUser: { request } } },
      },
    } as unknown as RequestHandlerContext,
    request,
  };
};

const makeResponse = () => ({
  ok: jest.fn(payload => payload),
  badRequest: jest.fn(payload => payload),
});

const exportAgentsCsv = async (
  uiSettings: Record<string, unknown> = { 'reports.csv.maxRows': 10_000 },
  path = '/agents',
  agent: Record<string, unknown> = AGENT_WITH_FORMULA_OS_NAME,
  fields?: string[],
) => {
  const ctrl = new WazuhApiCtrl();
  const { context } = makeContext([agent], uiSettings);
  const response = makeResponse();

  const result = await ctrl.csv(
    context,
    {
      body: { path, id: 'default', filters: [], fields },
    } as unknown as OpenSearchDashboardsRequest,
    response as unknown as OpenSearchDashboardsResponseFactory,
  );

  return { context, response, result };
};

const cellAt = (csv: string, title: string) => {
  const [header, row] = csv.split('\n');
  const index = header.split(',').indexOf(title);

  expect(index).toBeGreaterThanOrEqual(0);

  return row.split(',')[index];
};

describe('WazuhApiCtrl.csv', () => {
  beforeEach(() => jest.clearAllMocks());

  it('writes the size field of a response under the Size title', async () => {
    const { response } = await exportAgentsCsv(undefined, '/syscheck/001', {
      file: '/etc/hosts',
      size: 12,
    });

    expect(response.ok.mock.calls[0][0].body).toBe('File,Size\n/etc/hosts,12');
  });

  it('neutralizes a nested os.name reported as a formula', async () => {
    const { response } = await exportAgentsCsv();

    const { body } = response.ok.mock.calls[0][0];

    expect(cellAt(body, 'OS name')).toBe("'=1+1");
    expect(cellAt(body, 'Status')).toBe('active');
  });

  it('neutralizes without consulting any CSV escaping setting', async () => {
    const { context, response } = await exportAgentsCsv();

    const readKeys = (
      context.core.uiSettings.client.get as jest.Mock
    ).mock.calls.map(([key]: [string]) => key);

    expect(readKeys).not.toContain('csv.escapeFormulaValues');
    expect(cellAt(response.ok.mock.calls[0][0].body, 'OS name')).toBe("'=1+1");
  });

  it('responds with a Content-Disposition attachment filename', async () => {
    const { response } = await exportAgentsCsv();

    const { headers } = response.ok.mock.calls[0][0];

    expect(headers['Content-Type']).toBe('text/csv');
    expect(headers['Content-Disposition']).toBe(
      'attachment; filename="agents.csv"',
    );
  });

  it.each(['/agents', '/groups/default/agents'])(
    'exports only the agent columns the API can fill for %s',
    async path => {
      const { response } = await exportAgentsCsv(undefined, path);

      const [header] = response.ok.mock.calls[0][0].body.split('\n');

      expect(header.split(',')).toEqual([
        'ID',
        'Status',
        'Name',
        'IP address',
        'Group',
        'Registration date',
        'Version',
        'Last keep alive',
        'OS version architecture',
        'OS version major',
        'OS version minor',
        'OS name',
        'OS platform',
        'OS version',
      ]);
    },
  );

  it('writes only the requested fields, in the requested order', async () => {
    const fields = ['name', 'id', 'os.name', 'os.version', 'group'];
    const { response } = await exportAgentsCsv(
      undefined,
      '/agents',
      undefined,
      fields,
    );

    const [header, row] = response.ok.mock.calls[0][0].body.split('\n');

    expect(header.split(',')).toEqual([
      'Name',
      'ID',
      'OS name',
      'OS version',
      'Group',
    ]);
    expect(row).toBe("agent-1,001,'=1+1,22.04,default");
  });

  it('keeps the fixed columns of the files of a group when fields are requested', async () => {
    const { response } = await exportAgentsCsv(
      undefined,
      '/groups/default/files',
      { filename: 'agent.conf', hash: { md5: 'abc' } },
      ['name'],
    );

    const [header] = response.ok.mock.calls[0][0].body.split('\n');

    expect(header.split(',')).toEqual(['File', 'Checksum']);
  });

  it('does not apply the agent columns to the files of a group', async () => {
    const { response } = await exportAgentsCsv(
      undefined,
      '/groups/default/files',
    );

    const [header] = response.ok.mock.calls[0][0].body.split('\n');

    expect(header.split(',')).toContain('Manager');
  });

  it.each`
    group                | expected
    ${['linux-servers']} | ${'linux-servers'}
    ${['a', 'b']}        | ${'"a, b"'}
  `('writes the groups $group as plain names', async ({ group, expected }) => {
    const { response } = await exportAgentsCsv(undefined, '/agents', {
      ...AGENT_WITH_FORMULA_OS_NAME,
      group,
    });

    const [, row] = response.ok.mock.calls[0][0].body.split('\n');

    expect(row.startsWith(`001,active,agent-1,172.16.0.2,${expected},`)).toBe(
      true,
    );
  });

  // The filename is derived from the caller-supplied path, so it must not be
  // able to break out of the quoted value or start a new header.
  it.each`
    path                              | expected
    ${'/agents"; filename="evil.exe'} | ${'agents-filename-evil.exe'}
    ${'/agents\r\nSet-Cookie: a=b'}   | ${'agents-Set-Cookie-a-b'}
    ${'/agents/../../etc/passwd'}     | ${'agents-..-..-etc-passwd'}
  `(
    'neutralizes $path in the Content-Disposition filename',
    async ({ path, expected }) => {
      const { response } = await exportAgentsCsv(
        { 'reports.csv.maxRows': 10_000 },
        path as string,
      );

      const disposition = response.ok.mock.calls[0][0].headers[
        'Content-Disposition'
      ] as string;

      expect(disposition).toBe(`attachment; filename="${expected}.csv"`);

      const filename = disposition.match(/^attachment; filename="(.*)"$/)?.[1];

      // Only characters the sanitizer allows: deleting it would fail here.
      expect(filename).toMatch(/^[\w.-]+$/);
    },
  );

  // `params` is mutated in place across pagination calls, so a mock that only
  // resolves a value can't tell what it looked like at call time: snapshot it
  // synchronously instead.
  const makeSnapshottingContext = (
    affectedItems: Record<string, unknown>[],
    uiSettings: Record<string, unknown>,
  ) => {
    const paramsSnapshots: Record<string, unknown>[] = [];
    const request = jest.fn((...args: unknown[]) => {
      const options = args[2] as { params: Record<string, unknown> };

      paramsSnapshots.push({ ...options.params });

      return Promise.resolve({
        data: {
          data: {
            /* eslint-disable camelcase -- Wazuh Server API response field names */
            total_affected_items: affectedItems.length,
            affected_items: affectedItems,
            /* eslint-enable camelcase */
          },
        },
      });
    });

    return {
      context: {
        core: {
          uiSettings: {
            client: {
              get: jest.fn((key: string) => Promise.resolve(uiSettings[key])),
            },
          },
        },
        wazuh: {
          logger: { debug: jest.fn(), error: jest.fn() },
          api: { client: { asCurrentUser: { request } } },
        },
      } as unknown as RequestHandlerContext,
      paramsSnapshots,
    };
  };

  // A `limit` filter must never override the server-enforced page size:
  // doing so turns one request into thousands of Manager API calls.
  it('ignores a caller-supplied limit filter and keeps the page size at 500', async () => {
    const totalItems = 50;
    const affectedItems = Array.from({ length: totalItems }, (_, index) => ({
      ...AGENT_WITH_FORMULA_OS_NAME,
      id: `${index}`,
    }));
    const ctrl = new WazuhApiCtrl();
    const { context, paramsSnapshots } = makeSnapshottingContext(
      affectedItems,
      { 'reports.csv.maxRows': 10_000 },
    );
    const response = makeResponse();

    await ctrl.csv(
      context,
      {
        body: {
          path: '/agents',
          id: 'default',
          filters: [{ name: 'limit', value: 1 }],
        },
      } as unknown as OpenSearchDashboardsRequest,
      response as unknown as OpenSearchDashboardsResponseFactory,
    );

    expect(paramsSnapshots.length).toBeGreaterThan(0);
    expect(paramsSnapshots.every(params => params.limit === 500)).toBe(true);
  });

  it('ignores a caller-supplied offset filter on the first page request', async () => {
    const { context, paramsSnapshots } = makeSnapshottingContext(
      [AGENT_WITH_FORMULA_OS_NAME],
      { 'reports.csv.maxRows': 10_000 },
    );
    const ctrl = new WazuhApiCtrl();
    const response = makeResponse();

    await ctrl.csv(
      context,
      {
        body: {
          path: '/agents',
          id: 'default',
          filters: [{ name: 'offset', value: 999 }],
        },
      } as unknown as OpenSearchDashboardsRequest,
      response as unknown as OpenSearchDashboardsResponseFactory,
    );

    expect(paramsSnapshots[0].offset).toBeUndefined();
  });
});

describe('WazuhApiCtrl.checkStoredAPI', () => {
  const API_HOST = {
    id: 'default',
    url: 'https://server-api',
    port: 55000,
    username: 'wazuh-internal-client',
    // eslint-disable-next-line camelcase -- API host setting name
    run_as: false,
    key: '/etc/wazuh/key.pem',
    cert: '/etc/wazuh/cert.pem',
    ca: '/etc/wazuh/ca.pem',
  };

  const checkStoredAPI = async (getRegistryDataByHost: jest.Mock) => {
    const internalRequest = jest.fn();
    const context = {
      wazuh: {
        logger: { debug: jest.fn(), error: jest.fn() },
        api: { client: { asInternalUser: { request: internalRequest } } },
      },
      // eslint-disable-next-line camelcase -- OSD request context key
      wazuh_core: {
        manageHosts: {
          getEntries: jest.fn().mockResolvedValue([]),
          get: jest.fn().mockResolvedValue(API_HOST),
          getRegistryDataByHost,
        },
      },
    } as unknown as RequestHandlerContext;
    const response = makeResponse();

    await new WazuhApiCtrl().checkStoredAPI(
      context,
      { body: { id: 'default' } } as unknown as OpenSearchDashboardsRequest,
      response as unknown as OpenSearchDashboardsResponseFactory,
    );

    return { internalRequest, response };
  };

  it('gets the cluster info from the registry data only', async () => {
    const getRegistryDataByHost = jest
      .fn()
      .mockResolvedValue({ node: 'node01', cluster: 'wazuh' });

    const { internalRequest, response } = await checkStoredAPI(
      getRegistryDataByHost,
    );

    expect(getRegistryDataByHost).toHaveBeenCalledTimes(1);
    expect(internalRequest).not.toHaveBeenCalled();
    expect(response.ok.mock.calls[0][0].body.data.cluster_info).toEqual({
      cluster: 'wazuh',
    });
  });

  it('returns only the host id and cluster info', async () => {
    const getRegistryDataByHost = jest
      .fn()
      .mockResolvedValue({ node: 'node01', cluster: 'wazuh' });

    const { response } = await checkStoredAPI(getRegistryDataByHost);

    expect(response.ok.mock.calls[0][0].body.data).toEqual({
      id: 'default',
      // eslint-disable-next-line camelcase -- response field name
      cluster_info: { cluster: 'wazuh' },
    });
  });

  it('reports the API as down when the connection is refused', async () => {
    const getRegistryDataByHost = jest
      .fn()
      .mockRejectedValue(
        Object.assign(new Error('refused'), { code: 'ECONNREFUSED' }),
      );

    const { response } = await checkStoredAPI(getRegistryDataByHost);

    expect(response.ok.mock.calls[0][0].body.data).toEqual({ apiIsDown: true });
  });
});

describe('WazuhApiCtrl.checkAPI', () => {
  it('returns the registry data without the manager node name', async () => {
    const internalRequest = jest.fn().mockResolvedValue({
      status: 200,
      data: {
        // eslint-disable-next-line camelcase -- Server API response field name
        data: { affected_items: [{ node: 'node01', cluster: 'wazuh' }] },
      },
    });
    const getRegistryDataByHost = jest.fn().mockResolvedValue({
      node: 'node01',
      cluster: 'wazuh',
      // eslint-disable-next-line camelcase -- registry field name
      allow_run_as: 3,
      // eslint-disable-next-line camelcase -- registry field name
      verify_ca: true,
    });
    const context = {
      wazuh: {
        logger: { debug: jest.fn(), warn: jest.fn(), error: jest.fn() },
        api: { client: { asInternalUser: { request: internalRequest } } },
      },
      // eslint-disable-next-line camelcase -- OSD request context key
      wazuh_core: {
        manageHosts: {
          get: jest.fn().mockResolvedValue({ id: 'default' }),
          getRegistryDataByHost,
        },
      },
    } as unknown as RequestHandlerContext;
    const response = makeResponse();

    await new WazuhApiCtrl().checkAPI(
      context,
      { body: { id: 'default' } } as unknown as OpenSearchDashboardsRequest,
      response as unknown as OpenSearchDashboardsResponseFactory,
    );

    expect(response.ok.mock.calls[0][0].body).toEqual({
      cluster: 'wazuh',
      // eslint-disable-next-line camelcase -- response field name
      allow_run_as: 3,
      // eslint-disable-next-line camelcase -- response field name
      verify_ca: true,
    });
  });
});

const createContext = (request: jest.Mock) => ({
  wazuh: {
    logger: {
      debug: jest.fn(),
      error: jest.fn(),
    },
    api: { client: { asCurrentUser: { request } } },
  },
  wazuh_core: {
    manageHosts: { get: jest.fn(() => Promise.resolve({ id: 'default' })) },
  },
});

const createResponse = () => ({
  ok: jest.fn(options => options),
  custom: jest.fn(options => options),
  customError: jest.fn(options => options),
});

describe('WazuhApiCtrl.makeRequest from Dev Tools', () => {
  it('returns the body of a Server API refusal as is, with its status code', async () => {
    const apiBody = {
      title: 'Permission Denied',
      detail: 'Permission denied: Resource type: *:*',
      remediation: 'Please, make sure you have permissions',
      dapi_errors: {
        node01: { error: 'Permission denied: Resource type: *:*' },
      },
      error: 4000,
    };
    const request = jest.fn(() =>
      Promise.reject(
        Object.assign(new Error('Request failed with status code 403'), {
          response: { status: 403, data: apiBody },
        }),
      ),
    );
    const response = createResponse();

    await new WazuhApiCtrl().makeRequest(
      createContext(request),
      'POST',
      '/groups',
      { body: { group_id: 'test' }, devTools: true },
      'default',
      response,
    );

    expect(response.custom).toHaveBeenCalledTimes(1);
    const { statusCode, body, headers } = response.custom.mock.calls[0][0];
    expect(statusCode).toBe(403);
    // A buffer, so the platform does not reduce it to {statusCode, error, message}
    expect(Buffer.isBuffer(body)).toBe(true);
    expect(JSON.parse(body.toString())).toEqual(apiBody);
    expect(headers).toEqual({ 'content-type': 'application/json' });
  });

  it('returns a message when the Server API refusal has no body', async () => {
    const request = jest.fn(() =>
      Promise.reject(
        Object.assign(new Error('Request failed with status code 502'), {
          response: { status: 502 },
        }),
      ),
    );
    const response = createResponse();

    await new WazuhApiCtrl().makeRequest(
      createContext(request),
      'GET',
      '/agents',
      { devTools: true },
      'default',
      response,
    );

    const { statusCode, body } = response.custom.mock.calls[0][0];
    expect(statusCode).toBe(502);
    expect(JSON.parse(body.toString())).toEqual({
      message: 'Request failed with status code 502',
    });
  });
});
