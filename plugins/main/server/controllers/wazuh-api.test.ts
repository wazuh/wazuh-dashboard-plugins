import { WazuhApiCtrl } from './wazuh-api';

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
    configuration: {
      get: jest.fn(() => Promise.resolve({ 'reports.csv.maxRows': 10 })),
    },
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

describe('WazuhApiCtrl.makeRequest without a Server API response', () => {
  it('logs and returns the error of the request', async () => {
    const message = 'connect ECONNREFUSED 127.0.0.1:55000';
    const request = jest.fn(() =>
      Promise.reject(
        Object.assign(new Error(message), {
          isAxiosError: true,
          code: 'ECONNREFUSED',
        }),
      ),
    );
    const context = createContext(request);
    const response = createResponse();

    await new WazuhApiCtrl().makeRequest(
      context,
      'GET',
      '/manager/status',
      {},
      'default',
      response,
    );

    expect(context.wazuh.logger.error).toHaveBeenCalledWith(message);
    const { statusCode, body } = response.custom.mock.calls[0][0];
    expect(statusCode).toBe(500);
    expect(body.message).toContain(message);
  });
});

describe('WazuhApiCtrl.csv', () => {
  it('writes the size field of a response under the Size title', async () => {
    const request = jest.fn(() =>
      Promise.resolve({
        data: {
          data: {
            total_affected_items: 1,
            affected_items: [{ file: '/etc/hosts', size: 12 }],
          },
        },
      }),
    );
    const context = createContext(request);
    const response = createResponse();

    await new WazuhApiCtrl().csv(
      context,
      { body: { id: 'default', path: '/syscheck/001' } },
      response,
    );

    expect(response.ok.mock.calls[0][0].body).toBe('File,Size\n/etc/hosts,12');
  });

  it('neutralizes formula values, also nested, but not numbers or titles', async () => {
    const request = jest.fn(() =>
      Promise.resolve({
        data: {
          data: {
            total_affected_items: 1,
            affected_items: [
              { name: '=1+1', os: { name: '@x' }, tags: ['+y'], count: -5 },
            ],
          },
        },
      }),
    );
    const response = createResponse();

    await new WazuhApiCtrl().csv(
      createContext(request),
      { body: { id: 'default', path: '/syscheck/001' } },
      response,
    );

    expect(response.ok.mock.calls[0][0].body).toBe(
      `Name,Operating system,tags,Count\n'=1+1,"{""name"":""'@x""}","[""'+y""]",-5`,
    );
  });
});
