/* eslint-disable camelcase -- OAuth and CTI fields keep their API names */
import { Router } from '../../../../../src/core/server/http/router/router';
import { HttpServer } from '../../../../../src/core/server/http/http_server';
import { loggingSystemMock } from '../../../../../src/core/server/logging/logging_system.mock';
import { ByteSizeValue } from '@osd/config-schema';
import {
  routes,
  CTI_OAUTH_DEVICE_GRANT_TYPE,
  CTI_REGISTRATION_COMPLETED_BODY,
} from '../../../common/constants';
import { CTI_REGISTRATION_ERROR_SOURCE } from '../../../common/cti-registration-error';
import { getCtiTokenRoute } from './token';
import {
  getCtiToken,
  pollCtiToken,
  postContentManagerSubscription,
  resolveCtiOAuthClientId,
  evaluateCtiRegistrationPermission,
} from '../../services/cti-registration';
import {
  CtiRegistrationStore,
  parseDeviceAuthorizationForStore,
} from '../../services/cti-registration/cti-registration-store';
import supertest from 'supertest';
import { errors } from '@opensearch-project/opensearch';
import { AxiosError } from 'axios';

jest.mock('../../plugin-services', () => ({
  getWazuhCheckUpdatesServices: () => ({
    logger: { warn: jest.fn(), error: jest.fn() },
  }),
}));

const serverAddress = '127.0.0.1';
const port = 11006;

const mockedGetCtiToken = getCtiToken as jest.Mock;
const mockedPollCtiToken = pollCtiToken as jest.Mock;
const mockedResolve = resolveCtiOAuthClientId as jest.Mock;
const mockedPostContentManagerSubscription =
  postContentManagerSubscription as jest.Mock;
const mockedEvaluatePermission = evaluateCtiRegistrationPermission as jest.Mock;

jest.mock('../../services/cti-registration', () => ({
  CtiConfigurationError: class CtiConfigurationError extends Error {},
  getCtiToken: jest.fn(),
  pollCtiToken: jest.fn(),
  resolveCtiOAuthClientId: jest.fn(),
  getCtiConsoleBaseUrl: jest.fn(),
  fetchClusterUuid: jest.fn(),
  postContentManagerSubscription: jest.fn(() => Promise.resolve()),
  evaluateCtiRegistrationPermission: jest.fn(),
}));

const loggingService = loggingSystemMock.create();
const logger = loggingService.get();
const mockWazuhClient = { asCurrentUser: {} };
const context = {
  core: {
    opensearch: {
      client: mockWazuhClient,
    },
  },
  wazuh_check_updates: {
    security: {
      getCurrentUser: () => ({ username: 'admin' }),
    },
  },
};
const enhanceWithContext = (fn: (...args: unknown[]) => unknown) =>
  fn.bind(null, context);
let server: HttpServer;
let innerServer: { listener: import('http').Server };

beforeAll(async () => {
  const config = {
    name: 'plugin_platform',
    host: serverAddress,
    maxPayload: new ByteSizeValue(1024),
    port,
    ssl: { enabled: false },
    compression: { enabled: true },
    requestId: {
      allowFromAnyIp: true,
      ipAllowlist: [],
    },
  } as unknown as Parameters<HttpServer['setup']>[0];

  server = new HttpServer(loggingService, 'tests');
  const router = new Router('', logger, enhanceWithContext);
  const { registerRouter, server: innerServerTest } = await server.setup(
    config,
  );
  innerServer = innerServerTest;

  getCtiTokenRoute(router);
  registerRouter(router);
  await server.start();
});

afterAll(async () => {
  CtiRegistrationStore.resetForTests();
  await server.stop();
  jest.clearAllMocks();
});

describe('CTI token route', () => {
  beforeEach(() => {
    CtiRegistrationStore.resetForTests();
    mockedResolve.mockResolvedValue('resolved-client-id');
    mockedEvaluatePermission.mockResolvedValue({
      accessAllowed: true,
      missingPrivileges: [],
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  test(`POST ${routes.token} device authorization forwards getCtiToken`, async () => {
    mockedGetCtiToken.mockResolvedValue({
      device_code: 'dc1',
      user_code: 'WZH-1',
    });

    const response = await supertest(innerServer.listener)
      .post(routes.token)
      .send({})
      .expect(200);

    expect(response.body).toEqual({
      device_code: 'dc1',
      user_code: 'WZH-1',
      verification_uri: '',
      verification_uri_complete: '',
    });
    expect(mockedResolve).toHaveBeenCalledWith();
    expect(mockedEvaluatePermission).toHaveBeenCalledWith(mockWazuhClient);
    expect(mockedGetCtiToken).toHaveBeenCalledWith('resolved-client-id');
    expect(mockedPollCtiToken).not.toHaveBeenCalled();
  });

  test('POST device authorization persists registration in store', async () => {
    mockedGetCtiToken.mockResolvedValue({
      device_code: 'dc1',
      user_code: 'WZH-1',
      verification_uri: 'https://example.test/register',
      verification_uri_complete:
        'https://example.test/register?user_code=WZH-1',
      expires_in: 600,
      interval: 7,
    });

    await supertest(innerServer.listener)
      .post(routes.token)
      .send({})
      .expect(200);

    const stored =
      CtiRegistrationStore.getInstance().getStatus('resolved-client-id');
    expect(stored?.device_code).toBe('dc1');
    expect(stored?.poll_interval_sec).toBe(7);
    expect(stored?.registrationComplete).toBe(false);
  });

  test('POST device authorization answers with the validated links, as the status route stores them', async () => {
    mockedGetCtiToken.mockResolvedValue({
      device_code: 'dc1',
      user_code: 'WZH-1',
      verification_uri: 'https://example.test/register',
      verification_uri_complete: 'https://other.test/register?user_code=WZH-1',
      expires_in: 600,
      interval: 5,
    });

    const response = await supertest(innerServer.listener)
      .post(routes.token)
      .send({})
      .expect(200);

    expect(response.body.verification_uri).toBe(
      'https://example.test/register',
    );
    expect(response.body.verification_uri_complete).toBe(
      'https://example.test/register?user_code=WZH-1',
    );
    const stored =
      CtiRegistrationStore.getInstance().getStatus('resolved-client-id');
    expect(stored?.verification_uri).toBe(response.body.verification_uri);
    expect(stored?.verification_uri_complete).toBe(
      response.body.verification_uri_complete,
    );
  });

  test('POST device authorization drops links that are not https', async () => {
    mockedGetCtiToken.mockResolvedValue({
      device_code: 'dc1',
      user_code: 'WZH-1',
      verification_uri: 'http://example.test/register',
      verification_uri_complete: 'javascript:alert(1)',
    });

    const response = await supertest(innerServer.listener)
      .post(routes.token)
      .send({})
      .expect(200);

    expect(response.body.verification_uri).toBe('');
    expect(response.body.verification_uri_complete).toBe('');
  });

  test('POST polling OAuth terminal error clears registration store', async () => {
    const parsed = parseDeviceAuthorizationForStore({
      device_code: 'dc1',
      user_code: 'WZH-1',
      verification_uri: 'https://example.test/register',
      expires_in: 600,
      interval: 5,
    });
    CtiRegistrationStore.getInstance().setInProgress(
      'resolved-client-id',
      parsed,
    );

    mockedPollCtiToken.mockResolvedValue({ error: 'access_denied' });

    await supertest(innerServer.listener)
      .post(routes.token)
      .send({
        grant_type: CTI_OAUTH_DEVICE_GRANT_TYPE,
        device_code: 'dc1',
      })
      .expect(200);

    expect(
      CtiRegistrationStore.getInstance().getStatus('resolved-client-id'),
    ).toBeUndefined();
  });

  test(`POST ${routes.token} polling returns success marker without token fields`, async () => {
    CtiRegistrationStore.getInstance().setInProgress(
      'resolved-client-id',
      parseDeviceAuthorizationForStore({
        device_code: 'dc1',
        user_code: 'WZH-1',
        verification_uri: 'https://example.test/register',
        verification_uri_complete:
          'https://example.test/register?user_code=WZH-1',
        expires_in: 600,
        interval: 5,
      }),
    );
    mockedPollCtiToken.mockResolvedValue({ access_token: 'tok' });

    const response = await supertest(innerServer.listener)
      .post(routes.token)
      .send({
        grant_type: CTI_OAUTH_DEVICE_GRANT_TYPE,
        device_code: 'dc1',
      })
      .expect(200);

    expect(response.body).toEqual(CTI_REGISTRATION_COMPLETED_BODY);
    expect(mockedPollCtiToken).toHaveBeenCalledWith(
      'resolved-client-id',
      'dc1',
    );
    expect(mockedGetCtiToken).not.toHaveBeenCalled();
    expect(mockedPostContentManagerSubscription).toHaveBeenCalledWith(
      mockWazuhClient,
      'tok',
    );
    expect(
      CtiRegistrationStore.getInstance().getStatus('resolved-client-id')
        ?.registrationComplete,
    ).toBe(true);
  });

  test('POST polling returns 503 when Content Manager subscription fails', async () => {
    mockedPollCtiToken.mockResolvedValue({ access_token: 'tok' });
    mockedPostContentManagerSubscription.mockRejectedValueOnce(
      new Error('upstream failed'),
    );

    await supertest(innerServer.listener)
      .post(routes.token)
      .send({
        grant_type: CTI_OAUTH_DEVICE_GRANT_TYPE,
        device_code: 'dc1',
      })
      .expect(503);

    expect(
      CtiRegistrationStore.getInstance().getStatus('resolved-client-id'),
    ).toBeUndefined();
  });

  describe('when polls for the same device code race', () => {
    const pendingRegistration = () =>
      CtiRegistrationStore.getInstance().setInProgress(
        'resolved-client-id',
        parseDeviceAuthorizationForStore({
          device_code: 'dc1',
          user_code: 'WZH-1',
          verification_uri: 'https://example.test/register',
          expires_in: 600,
          interval: 5,
        }),
      );

    const poll = () =>
      supertest(innerServer.listener).post(routes.token).send({
        grant_type: CTI_OAUTH_DEVICE_GRANT_TYPE,
        device_code: 'dc1',
      });

    test('concurrent polls share one exchange and all report success', async () => {
      pendingRegistration();
      let redeem: (body: unknown) => void = () => undefined;
      // The Wazuh Console redeems a code once; a second exchange would get not_found.
      mockedPollCtiToken.mockImplementationOnce(
        () =>
          new Promise(resolve => {
            redeem = resolve;
          }),
      );
      mockedPollCtiToken.mockResolvedValue({ error: 'not_found' });

      const first = poll().then(response => response);
      const second = poll().then(response => response);
      await new Promise(resolve => setTimeout(resolve, 50));
      redeem({ access_token: 'tok' });
      const responses = await Promise.all([first, second]);

      expect(mockedPollCtiToken).toHaveBeenCalledTimes(1);
      responses.forEach(response => {
        expect(response.status).toBe(200);
        expect(response.body).toEqual(CTI_REGISTRATION_COMPLETED_BODY);
      });
      expect(
        CtiRegistrationStore.getInstance().getStatus('resolved-client-id')
          ?.registrationComplete,
      ).toBe(true);
    });

    test('a poll after the registration completed does not reach the Wazuh Console', async () => {
      pendingRegistration();
      CtiRegistrationStore.getInstance().setRegistrationComplete(
        'resolved-client-id',
      );

      const response = await poll().expect(200);

      expect(response.body).toEqual(CTI_REGISTRATION_COMPLETED_BODY);
      expect(mockedPollCtiToken).not.toHaveBeenCalled();
    });

    test('a terminal error never drops a registration completed meanwhile', async () => {
      pendingRegistration();
      mockedPollCtiToken.mockImplementation(() => {
        // Another request completed the registration while this one waited.
        CtiRegistrationStore.getInstance().setRegistrationComplete(
          'resolved-client-id',
        );
        return Promise.resolve({ error: 'not_found' });
      });

      const response = await poll().expect(200);

      expect(response.body).toEqual(CTI_REGISTRATION_COMPLETED_BODY);
      expect(
        CtiRegistrationStore.getInstance().getStatus('resolved-client-id')
          ?.registrationComplete,
      ).toBe(true);
    });
  });

  test('POST rejects partial polling body', async () => {
    await supertest(innerServer.listener)
      .post(routes.token)
      .send({ device_code: 'dc1' })
      .expect(400);

    expect(mockedPollCtiToken).not.toHaveBeenCalled();
    expect(mockedGetCtiToken).not.toHaveBeenCalled();
  });

  describe(`DELETE ${routes.token}`, () => {
    const inProgress = () =>
      CtiRegistrationStore.getInstance().setInProgress(
        'resolved-client-id',
        parseDeviceAuthorizationForStore({
          device_code: 'dc1',
          user_code: 'WZH-1',
          verification_uri: 'https://example.test/register',
          expires_in: 600,
          interval: 5,
        }),
      );

    test('clears a pending activation', async () => {
      inProgress();

      const response = await supertest(innerServer.listener)
        .delete(routes.token)
        .expect(200);

      expect(response.body).toEqual({ success: true });
      expect(
        CtiRegistrationStore.getInstance().getStatus('resolved-client-id'),
      ).toBeUndefined();
    });

    test('keeps a completed registration', async () => {
      inProgress();
      CtiRegistrationStore.getInstance().setRegistrationComplete(
        'resolved-client-id',
      );

      await supertest(innerServer.listener).delete(routes.token).expect(200);

      expect(
        CtiRegistrationStore.getInstance().getStatus('resolved-client-id')
          ?.registrationComplete,
      ).toBe(true);
    });

    test('is a no-op when nothing is pending', async () => {
      await supertest(innerServer.listener).delete(routes.token).expect(200);

      expect(
        CtiRegistrationStore.getInstance().getStatus('resolved-client-id'),
      ).toBeUndefined();
    });
  });
  describe('POST start errors name the side that failed', () => {
    test('an indexer error while reading the environment identifier answers 503 from the indexer', async () => {
      mockedResolve.mockRejectedValue(
        new errors.ResponseError({ body: {}, statusCode: 429 } as never),
      );

      const response = await supertest(innerServer.listener)
        .post(routes.token)
        .send({})
        .expect(503);

      expect(response.body.attributes).toEqual({
        source: CTI_REGISTRATION_ERROR_SOURCE.indexer,
      });
      expect(mockedGetCtiToken).not.toHaveBeenCalled();
    });

    test('a CTI Console error keeps its status and names the CTI Console', async () => {
      mockedGetCtiToken.mockRejectedValue(
        new AxiosError(
          'Request failed with status code 502',
          undefined,
          undefined,
          undefined,
          {
            status: 502,
          } as never,
        ),
      );

      const response = await supertest(innerServer.listener)
        .post(routes.token)
        .send({})
        .expect(502);

      expect(response.body.message).toBe('Request failed with status code 502');
      expect(response.body.attributes).toEqual({
        source: CTI_REGISTRATION_ERROR_SOURCE.ctiConsole,
      });
    });

    test('a permission probe that could not be evaluated names the indexer', async () => {
      mockedEvaluatePermission.mockResolvedValue(null);

      const response = await supertest(innerServer.listener)
        .post(routes.token)
        .send({})
        .expect(503);

      expect(response.body.attributes).toEqual({
        source: CTI_REGISTRATION_ERROR_SOURCE.indexer,
      });
    });
  });

  describe('server-side permission check', () => {
    const pending = () =>
      CtiRegistrationStore.getInstance().setInProgress(
        'resolved-client-id',
        parseDeviceAuthorizationForStore({
          device_code: 'dc-admin',
          user_code: 'WZH-1',
          verification_uri: 'https://example.test/register',
          expires_in: 600,
          interval: 5,
        }),
      );
    const deny = () =>
      mockedEvaluatePermission.mockResolvedValue({
        accessAllowed: false,
        missingPrivileges: [
          'cluster:admin/content_manager/subscription/create',
        ],
      });
    const notEvaluated = () => mockedEvaluatePermission.mockResolvedValue(null);
    const storedDeviceCode = () =>
      CtiRegistrationStore.getInstance().getStatus('resolved-client-id')
        ?.device_code;
    const poll = () =>
      supertest(innerServer.listener).post(routes.token).send({
        grant_type: CTI_OAUTH_DEVICE_GRANT_TYPE,
        device_code: 'dc-admin',
      });

    test.each([
      ['denied', deny, 403],
      ['not evaluated', notEvaluated, 503],
    ])(
      'POST start is refused when the permission is %s and keeps the pending activation',
      async (_label, setPermission, status) => {
        pending();
        setPermission();

        await supertest(innerServer.listener)
          .post(routes.token)
          .send({})
          .expect(status);

        expect(mockedGetCtiToken).not.toHaveBeenCalled();
        expect(mockedResolve).not.toHaveBeenCalled();
        expect(storedDeviceCode()).toBe('dc-admin');
      },
    );

    test.each([
      ['denied', deny, 403],
      ['not evaluated', notEvaluated, 503],
    ])(
      'POST poll is refused when the permission is %s, before reaching the Wazuh Console',
      async (_label, setPermission, status) => {
        pending();
        setPermission();

        await poll().expect(status);

        expect(mockedPollCtiToken).not.toHaveBeenCalled();
        expect(mockedPostContentManagerSubscription).not.toHaveBeenCalled();
        expect(storedDeviceCode()).toBe('dc-admin');
      },
    );

    test.each([
      ['denied', deny, 403],
      ['not evaluated', notEvaluated, 503],
    ])(
      'DELETE is refused when the permission is %s and keeps the pending activation',
      async (_label, setPermission, status) => {
        pending();
        setPermission();

        await supertest(innerServer.listener)
          .delete(routes.token)
          .expect(status);

        expect(storedDeviceCode()).toBe('dc-admin');
      },
    );

    test('a denied user does not join a poll already in flight', async () => {
      pending();
      let finishPoll: (body: Record<string, unknown>) => void = () => {};
      mockedPollCtiToken.mockReturnValueOnce(
        new Promise(resolve => {
          finishPoll = resolve;
        }),
      );
      const allowedPoll = poll().then(res => res);
      await new Promise(resolve => setTimeout(resolve, 50));

      deny();
      const deniedPoll = poll().then(res => res);
      await new Promise(resolve => setTimeout(resolve, 50));
      finishPoll({ error: 'authorization_pending' });

      expect((await deniedPoll).status).toBe(403);
      expect((await allowedPoll).status).toBe(200);
      expect(mockedPollCtiToken).toHaveBeenCalledTimes(1);
    });

    test('POST rejects a client_id in the body', async () => {
      await supertest(innerServer.listener)
        .post(routes.token)
        .send({ client_id: 'attacker-env' })
        .expect(400);

      expect(mockedGetCtiToken).not.toHaveBeenCalled();
    });
  });
});
