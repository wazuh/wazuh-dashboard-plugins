/* eslint-disable camelcase -- OAuth and CTI fields keep their API names */
import { Router } from '../../../../../src/core/server/http/router/router';
import { HttpServer } from '../../../../../src/core/server/http/http_server';
import { loggingSystemMock } from '../../../../../src/core/server/logging/logging_system.mock';
import { ByteSizeValue } from '@osd/config-schema';
import { routes } from '../../../common/constants';
import { getCtiRegistrationStatusRoute } from './status';
import {
  getCtiSubscriptionStatus,
  resolveCtiOAuthClientId,
  evaluateCtiRegistrationPermission,
} from '../../services/cti-registration';
import {
  CtiRegistrationStore,
  parseDeviceAuthorizationForStore,
} from '../../services/cti-registration/cti-registration-store';
import { triggerContentUpdateOnChange } from '../../services/cti-registration/trigger-content-update-on-change';
import supertest from 'supertest';
import { errors } from '@opensearch-project/opensearch';

const serverAddress = '127.0.0.1';
const port = 11007;

const mockedResolve = resolveCtiOAuthClientId as jest.Mock;
const mockedGetCtiSubscriptionStatus = getCtiSubscriptionStatus as jest.Mock;
const mockedEvaluatePermission = evaluateCtiRegistrationPermission as jest.Mock;
const mockedTriggerContentUpdateOnChange =
  triggerContentUpdateOnChange as jest.Mock;

jest.mock('../../services/cti-registration', () => ({
  resolveCtiOAuthClientId: jest.fn(),
  getCtiSubscriptionStatus: jest.fn().mockResolvedValue({
    message: null,
    status: null,
  }),
  evaluateCtiRegistrationPermission: jest.fn(),
}));

jest.mock(
  '../../services/cti-registration/trigger-content-update-on-change',
  () => ({
    triggerContentUpdateOnChange: jest
      .fn()
      .mockResolvedValue({ triggered: false, failed: false }),
  }),
);

jest.mock('../../plugin-services', () => {
  const loggerError = jest.fn();
  return {
    getWazuhCheckUpdatesServices: jest.fn().mockReturnValue({
      logger: { error: loggerError },
    }),
  };
});

import { getWazuhCheckUpdatesServices } from '../../plugin-services';
const mockedLoggerError = (getWazuhCheckUpdatesServices as jest.Mock)().logger
  .error as jest.Mock;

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
  } as any;

  server = new HttpServer(loggingService, 'tests');
  const router = new Router('', logger, enhanceWithContext);
  const { registerRouter, server: innerServerTest } = await server.setup(
    config,
  );
  innerServer = innerServerTest;

  getCtiRegistrationStatusRoute(router);
  registerRouter(router);
  await server.start();
});

afterAll(async () => {
  CtiRegistrationStore.resetForTests();
  await server.stop();
  jest.clearAllMocks();
});

describe('CTI registration status route', () => {
  it.each([401, 403])(
    'answers 503 and not %s when the indexer rejects the dashboard credentials',
    async indexerStatus => {
      mockedResolve.mockRejectedValue(
        new errors.ResponseError({
          body: {},
          statusCode: indexerStatus,
        } as never),
      );

      const response = await supertest(innerServer.listener).get(
        routes.ctiRegistrationStatus,
      );

      expect(response.status).toBe(503);
      expect(response.body.attributes).toEqual({ source: 'indexer' });
    },
  );

  beforeEach(() => {
    CtiRegistrationStore.resetForTests();
    mockedResolve.mockResolvedValue('env-uuid-1');
    mockedGetCtiSubscriptionStatus.mockResolvedValue({
      message: null,
      status: null,
    });
    mockedTriggerContentUpdateOnChange.mockResolvedValue({
      triggered: false,
      failed: false,
    });
    mockedLoggerError.mockClear();
    mockedEvaluatePermission.mockReset();
    mockedEvaluatePermission.mockResolvedValue({
      accessAllowed: true,
      missingPrivileges: [],
    });
  });

  test(`GET ${routes.ctiRegistrationStatus} when store is empty`, async () => {
    const response = await supertest(innerServer.listener)
      .get(routes.ctiRegistrationStatus)
      .expect(200);

    expect(response.body).toEqual({
      registrationComplete: false,
      inProgress: false,
      environment_uid: 'env-uuid-1',
      subscription: { message: null, status: null },
    });
    expect(mockedGetCtiSubscriptionStatus).toHaveBeenCalledWith(
      mockWazuhClient,
    );
  });

  test(`GET ${routes.ctiRegistrationStatus} when CTI subscription is registered`, async () => {
    mockedGetCtiSubscriptionStatus.mockResolvedValueOnce({
      message: {
        plan: { name: 'Premium Plan', is_public: true },
        is_registered: true,
      },
      status: 200,
    });

    const response = await supertest(innerServer.listener)
      .get(routes.ctiRegistrationStatus)
      .expect(200);

    expect(response.body).toEqual({
      registrationComplete: false,
      inProgress: false,
      environment_uid: 'env-uuid-1',
      subscription: {
        message: {
          plan: { name: 'Premium Plan', is_public: true },
          is_registered: true,
        },
        status: 200,
      },
    });
  });

  test(`GET ${routes.ctiRegistrationStatus} returns in-progress snapshot`, async () => {
    const parsed = parseDeviceAuthorizationForStore({
      device_code: 'dc-store',
      user_code: 'WZH-9',
      verification_uri: 'https://example.test/register',
      expires_in: 600,
      interval: 8,
    });
    CtiRegistrationStore.getInstance().setInProgress('env-uuid-1', {
      ...parsed,
      deviceAuthStartedAtMs: Date.now() - 90 * 1000,
    });

    const response = await supertest(innerServer.listener)
      .get(routes.ctiRegistrationStatus)
      .expect(200);

    expect(response.body.registrationComplete).toBe(false);
    expect(response.body.inProgress).toBe(true);
    expect(response.body.device_code).toBe('dc-store');
    expect(response.body.user_code).toBe('WZH-9');
    expect(response.body.poll_interval_sec).toBe(8);
    expect(typeof response.body.expires_in_remaining_sec).toBe('number');
    expect(response.body.pending_for_sec).toBe(90);
    expect(response.body.environment_uid).toBe('env-uuid-1');
    expect(response.body.subscription).toEqual({
      message: null,
      status: null,
    });
  });

  test(`GET ${routes.ctiRegistrationStatus} reports an expired code once and drops it`, async () => {
    CtiRegistrationStore.getInstance().setInProgress('env-uuid-1', {
      ...parseDeviceAuthorizationForStore({
        device_code: 'dc-old',
        user_code: 'WZH-0',
        verification_uri: 'https://example.test/register',
        expires_in: 600,
        interval: 5,
      }),
      deviceAuthExpiresAtMs: Date.now() - 1000,
    });

    const first = await supertest(innerServer.listener)
      .get(routes.ctiRegistrationStatus)
      .expect(200);
    expect(first.body).toMatchObject({
      registrationComplete: false,
      inProgress: false,
      codeExpired: true,
    });
    expect(first.body.user_code).toBeUndefined();

    const second = await supertest(innerServer.listener)
      .get(routes.ctiRegistrationStatus)
      .expect(200);
    expect(second.body.codeExpired).toBeUndefined();
    expect(CtiRegistrationStore.getInstance().getStatus('env-uuid-1')).toBe(
      undefined,
    );
  });

  test(`GET ${routes.ctiRegistrationStatus} when registration completed`, async () => {
    mockedGetCtiSubscriptionStatus.mockResolvedValueOnce({
      message: {
        plan: { name: 'Pro Plan', is_public: true },
        is_registered: true,
      },
      status: 200,
    });

    const parsed = parseDeviceAuthorizationForStore({
      device_code: 'dc1',
      user_code: 'WZH-1',
      verification_uri: 'https://example.test/register',
      expires_in: 600,
      interval: 5,
    });
    const store = CtiRegistrationStore.getInstance();
    store.setInProgress('env-uuid-1', parsed);
    store.setRegistrationComplete('env-uuid-1');

    const response = await supertest(innerServer.listener)
      .get(routes.ctiRegistrationStatus)
      .expect(200);

    expect(response.body).toEqual({
      registrationComplete: true,
      inProgress: false,
      environment_uid: 'env-uuid-1',
      subscription: {
        message: {
          plan: { name: 'Pro Plan', is_public: true },
          is_registered: true,
        },
        status: 200,
      },
    });
  });

  test(`GET ${routes.ctiRegistrationStatus} clears stale store when CM confirms the instance is not registered`, async () => {
    mockedGetCtiSubscriptionStatus.mockResolvedValueOnce({
      message: {
        plan: { name: '', is_public: true },
        is_registered: false,
      },
      status: 200,
    });

    const parsed = parseDeviceAuthorizationForStore({
      device_code: 'dc1',
      user_code: 'WZH-1',
      verification_uri: 'https://example.test/register',
      expires_in: 600,
      interval: 5,
    });
    const store = CtiRegistrationStore.getInstance();
    store.setInProgress('env-uuid-1', parsed);
    store.setRegistrationComplete('env-uuid-1');

    const response = await supertest(innerServer.listener)
      .get(routes.ctiRegistrationStatus)
      .expect(200);

    expect(response.body).toEqual({
      registrationComplete: false,
      inProgress: false,
      environment_uid: 'env-uuid-1',
      subscription: {
        message: { plan: { name: '', is_public: true }, is_registered: false },
        status: 200,
      },
    });
    expect(store.getStatus('env-uuid-1')).toBeUndefined();
  });

  test(`GET ${routes.ctiRegistrationStatus} keeps a completed registration when the subscription status is unknown (502)`, async () => {
    mockedGetCtiSubscriptionStatus.mockResolvedValueOnce({
      message: null,
      status: 502,
    });

    const parsed = parseDeviceAuthorizationForStore({
      device_code: 'dc1',
      user_code: 'WZH-1',
      verification_uri: 'https://example.test/register',
      expires_in: 600,
      interval: 5,
    });
    const store = CtiRegistrationStore.getInstance();
    store.setInProgress('env-uuid-1', parsed);
    store.setRegistrationComplete('env-uuid-1');

    const response = await supertest(innerServer.listener)
      .get(routes.ctiRegistrationStatus)
      .expect(200);

    expect(response.body).toEqual({
      registrationComplete: true,
      inProgress: false,
      environment_uid: 'env-uuid-1',
      subscription: { message: null, status: 502 },
    });
    expect(store.getStatus('env-uuid-1')).toBeDefined();
  });

  describe('content-update trigger integration', () => {
    test('fires the trigger silently and never surfaces its outcome on the response', async () => {
      mockedTriggerContentUpdateOnChange.mockResolvedValue({
        triggered: true,
        failed: false,
      });

      const response = await supertest(innerServer.listener)
        .get(routes.ctiRegistrationStatus)
        .expect(200);

      expect(response.body.contentUpdate).toBeUndefined();
      expect(mockedTriggerContentUpdateOnChange).toHaveBeenCalledWith(
        mockWazuhClient,
        'env-uuid-1',
        {
          message: null,
          status: null,
        },
      );
    });

    test('does not fail the response when the trigger rejects, and logs it instead', async () => {
      mockedTriggerContentUpdateOnChange.mockRejectedValue(
        new Error('Content Manager unreachable'),
      );

      const response = await supertest(innerServer.listener)
        .get(routes.ctiRegistrationStatus)
        .expect(200);

      expect(response.body.contentUpdate).toBeUndefined();

      // Give the un-awaited trigger's rejection handler a microtask turn.
      await new Promise(resolve => setImmediate(resolve));
      expect(mockedLoggerError).toHaveBeenCalledTimes(1);
      expect(mockedLoggerError.mock.calls[0][0]).toContain('env-uuid-1');
    });
  });
  describe('pending activation and the permission check', () => {
    const pending = () =>
      CtiRegistrationStore.getInstance().setInProgress(
        'env-uuid-1',
        parseDeviceAuthorizationForStore({
          device_code: 'dc-admin',
          user_code: 'WZH-9',
          verification_uri: 'https://example.test/register',
          verification_uri_complete:
            'https://example.test/register?user_code=WZH-9',
          expires_in: 600,
          interval: 8,
        }),
      );

    test('probes the permission as the requesting user', async () => {
      pending();

      await supertest(innerServer.listener)
        .get(routes.ctiRegistrationStatus)
        .expect(200);

      expect(mockedEvaluatePermission).toHaveBeenCalledWith(mockWazuhClient);
    });

    test('hides the pending codes from a user without the privilege', async () => {
      pending();
      mockedEvaluatePermission.mockResolvedValue({
        accessAllowed: false,
        missingPrivileges: [
          'cluster:admin/content_manager/subscription/create',
        ],
      });

      const response = await supertest(innerServer.listener)
        .get(routes.ctiRegistrationStatus)
        .expect(200);

      expect(response.body).toEqual({
        registrationComplete: false,
        inProgress: true,
        environment_uid: 'env-uuid-1',
        subscription: { message: null, status: null },
      });
      expect(
        CtiRegistrationStore.getInstance().getStatus('env-uuid-1')?.device_code,
      ).toBe('dc-admin');
    });

    test('answers 503 and keeps the activation when the probe cannot be evaluated', async () => {
      pending();
      mockedEvaluatePermission.mockResolvedValue(null);

      const response = await supertest(innerServer.listener)
        .get(routes.ctiRegistrationStatus)
        .expect(503);

      expect(response.body).not.toHaveProperty('device_code');
      expect(
        CtiRegistrationStore.getInstance().getStatus('env-uuid-1')?.device_code,
      ).toBe('dc-admin');
    });

    test('does not probe when nothing is pending', async () => {
      await supertest(innerServer.listener)
        .get(routes.ctiRegistrationStatus)
        .expect(200);

      expect(mockedEvaluatePermission).not.toHaveBeenCalled();
    });

    test('does not probe for a completed registration', async () => {
      pending();
      CtiRegistrationStore.getInstance().setRegistrationComplete('env-uuid-1');

      await supertest(innerServer.listener)
        .get(routes.ctiRegistrationStatus)
        .expect(200);

      expect(mockedEvaluatePermission).not.toHaveBeenCalled();
    });

    test('does not probe for an expired activation', async () => {
      CtiRegistrationStore.getInstance().setInProgress('env-uuid-1', {
        ...parseDeviceAuthorizationForStore({
          device_code: 'dc-old',
          user_code: 'WZH-0',
          verification_uri: 'https://example.test/register',
          expires_in: 600,
          interval: 5,
        }),
        deviceAuthExpiresAtMs: Date.now() - 1000,
      });

      const response = await supertest(innerServer.listener)
        .get(routes.ctiRegistrationStatus)
        .expect(200);

      expect(response.body.inProgress).toBe(false);
      expect(mockedEvaluatePermission).not.toHaveBeenCalled();
    });
  });
});
