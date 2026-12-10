/* eslint-disable camelcase -- CTI fields keep their API names */
import {
  clearCtiRegistration,
  fetchCtiRegistrationStatus,
  hydrateCtiFlowFromServer,
} from './cti-registration-status';
import { routes } from '../../common/constants';
import { ctiFlowState } from './cti-flow-state';
import { getCore } from '../plugin-services';

const mockHttpGet = jest.fn();
const mockHttpPost = jest.fn();
const mockHttpDelete = jest.fn();

jest.mock('../plugin-services', () => ({
  getCore: jest.fn(),
}));

(getCore as jest.Mock).mockReturnValue({
  http: { get: mockHttpGet, post: mockHttpPost, delete: mockHttpDelete },
});

describe('hydrateCtiFlowFromServer', () => {
  afterEach(() => {
    ctiFlowState.reset();
    mockHttpGet.mockReset();
  });

  it('keeps the registration complete when the subscription status is unknown (502)', async () => {
    mockHttpGet.mockResolvedValue({
      registrationComplete: true,
      inProgress: false,
      subscription: { message: null, status: 502 },
    });

    await hydrateCtiFlowFromServer();

    expect(ctiFlowState.isRegistrationComplete()).toBe(true);
    expect(ctiFlowState.isRegistered()).toBe(false);
    expect(ctiFlowState.getSubscription()).toEqual({
      message: null,
      status: 502,
    });
  });

  it('marks the registration complete when CM confirms it is registered', async () => {
    mockHttpGet.mockResolvedValue({
      registrationComplete: true,
      inProgress: false,
      subscription: {
        message: {
          plan: { name: 'basic', is_public: true },
          is_registered: true,
        },
        status: 200,
      },
    });

    await hydrateCtiFlowFromServer();

    expect(ctiFlowState.isRegistrationComplete()).toBe(true);
    expect(ctiFlowState.isRegistered()).toBe(true);
  });

  it('resets when CM confirms the instance is not registered and there is no active device flow', async () => {
    mockHttpGet.mockResolvedValue({
      registrationComplete: false,
      inProgress: false,
      subscription: {
        message: { plan: { name: '', is_public: true }, is_registered: false },
        status: 200,
      },
    });

    await hydrateCtiFlowFromServer();

    expect(ctiFlowState.isRegistrationComplete()).toBe(false);
    expect(ctiFlowState.isRegistered()).toBe(false);
  });

  it('keeps the environment UID in every state, also after a reset', async () => {
    ctiFlowState.setRegistrationComplete(true);
    mockHttpGet.mockResolvedValue({
      registrationComplete: false,
      inProgress: false,
      environment_uid: 'env-uuid-1',
      subscription: {
        message: {
          plan: { name: 'Open', is_public: true },
          is_registered: false,
        },
        status: 200,
      },
    });

    await hydrateCtiFlowFromServer();

    expect(ctiFlowState.isRegistrationComplete()).toBe(false);
    expect(ctiFlowState.getEnvironmentUid()).toBe('env-uuid-1');
    // Kept too, so the page can tell the registration ended.
    expect(ctiFlowState.getSubscription()?.message?.is_registered).toBe(false);
  });

  it('restores how long an in-progress device code has been pending', async () => {
    /* eslint-disable camelcase -- status API body uses snake_case */
    mockHttpGet.mockResolvedValue({
      registrationComplete: false,
      inProgress: true,
      device_code: 'dc-pending',
      user_code: 'WZH-1',
      verification_uri: 'https://example.test/register',
      expires_in_remaining_sec: 600,
      pending_for_sec: 90,
      environment_uid: 'env-uuid-1',
      subscription: { message: null, status: null },
    });
    /* eslint-enable camelcase */

    await hydrateCtiFlowFromServer();

    expect(ctiFlowState.getDeviceCode()).toBe('dc-pending');
    expect(ctiFlowState.getDeviceAuthPendingMs()).toBeGreaterThanOrEqual(
      90 * 1000,
    );
    expect(ctiFlowState.getEnvironmentUid()).toBe('env-uuid-1');
  });

  /* eslint-disable camelcase -- status API body uses snake_case */
  it('restores activation links that show and open the same origin, https only', async () => {
    mockHttpGet.mockResolvedValue({
      registrationComplete: false,
      inProgress: true,
      device_code: 'dc-pending',
      user_code: 'WZH-1',
      verification_uri: 'https://example.test/register',
      verification_uri_complete: 'https://other.test/register?user_code=WZH-1',
      expires_in_remaining_sec: 600,
      environment_uid: 'env-uuid-1',
      subscription: { message: null, status: null },
    });

    await hydrateCtiFlowFromServer();

    expect(ctiFlowState.getDeviceAuthLinks()).toEqual({
      user_code: 'WZH-1',
      verification_uri: 'https://example.test/register',
      verification_uri_complete:
        'https://example.test/register?user_code=WZH-1',
    });
  });

  it('restores no link target when the stored links are not https', async () => {
    mockHttpGet.mockResolvedValue({
      registrationComplete: false,
      inProgress: true,
      device_code: 'dc-pending',
      user_code: 'WZH-1',
      verification_uri: 'http://example.test/register',
      verification_uri_complete: 'data:text/html,x',
      expires_in_remaining_sec: 600,
      environment_uid: 'env-uuid-1',
      subscription: { message: null, status: null },
    });

    await hydrateCtiFlowFromServer();

    expect(ctiFlowState.getDeviceAuthLinks()).toEqual({
      user_code: 'WZH-1',
      verification_uri: '',
      verification_uri_complete: '',
    });
  });
  /* eslint-enable camelcase */
});

describe('fetchCtiRegistrationStatus', () => {
  afterEach(() => {
    ctiFlowState.reset();
    mockHttpGet.mockReset();
    mockHttpPost.mockReset();
  });

  it('shares one device-code poll between concurrent callers', async () => {
    /* eslint-disable camelcase -- status API body uses snake_case */
    const pending = {
      registrationComplete: false,
      inProgress: true,
      device_code: 'dc1',
      user_code: 'WZH-1',
      verification_uri: 'https://example.test/register',
      subscription: {
        message: { plan: { name: '', is_public: true }, is_registered: false },
        status: 200,
      },
    };
    const registered = {
      registrationComplete: true,
      inProgress: false,
      subscription: {
        message: {
          plan: { name: 'Open', is_public: true },
          is_registered: true,
        },
        status: 200,
      },
    };
    /* eslint-enable camelcase */
    mockHttpGet.mockResolvedValueOnce(pending).mockResolvedValue(registered);
    // A second exchange of the redeemed code would answer not_found.
    mockHttpPost
      .mockResolvedValueOnce({ success: true })
      .mockResolvedValue({ error: 'not_found' });

    const results = await Promise.all([
      fetchCtiRegistrationStatus(),
      fetchCtiRegistrationStatus(),
    ]);

    expect(mockHttpPost).toHaveBeenCalledTimes(1);
    results.forEach(result => expect(result.statusCode).toBe(200));
  });

  it('reports the expiry of the code this page was waiting for', async () => {
    ctiFlowState.setDeviceCode('dc-waiting');
    mockHttpGet.mockResolvedValue({
      registrationComplete: false,
      inProgress: false,
      codeExpired: true,
      subscription: { message: null, status: 404 },
    });

    const result = await fetchCtiRegistrationStatus();

    expect(result).toEqual({ statusCode: 460, message: 'expired_token' });
    expect(ctiFlowState.getDeviceCode()).toBeNull();
    expect(mockHttpPost).not.toHaveBeenCalled();
  });

  it('ignores an expired code this page was not waiting for', async () => {
    mockHttpGet.mockResolvedValue({
      registrationComplete: false,
      inProgress: false,
      codeExpired: true,
      subscription: { message: null, status: 404 },
    });

    const result = await fetchCtiRegistrationStatus();

    expect(result).toEqual({ statusCode: 404, message: '' });
  });

  it('starts a new request once the previous one settled', async () => {
    mockHttpGet.mockResolvedValue({
      registrationComplete: false,
      inProgress: false,
      subscription: { message: null, status: 404 },
    });

    await fetchCtiRegistrationStatus();
    await fetchCtiRegistrationStatus();

    expect(mockHttpGet).toHaveBeenCalledTimes(2);
  });

  it('sends a regular request by default', async () => {
    mockHttpGet.mockResolvedValue({
      registrationComplete: false,
      inProgress: false,
      subscription: { message: null, status: 404 },
    });

    await fetchCtiRegistrationStatus();

    expect(mockHttpGet).toHaveBeenCalledWith(routes.ctiRegistrationStatus, {
      asSystemRequest: false,
    });
  });

  it('flags a timer-driven read as a system request', async () => {
    mockHttpGet.mockResolvedValue({
      registrationComplete: true,
      inProgress: false,
      subscription: { message: null, status: 502 },
    });

    await fetchCtiRegistrationStatus({ asSystemRequest: true });

    expect(mockHttpGet).toHaveBeenCalledWith(routes.ctiRegistrationStatus, {
      asSystemRequest: true,
    });
  });

  it('reports the server message of a failed device-code poll', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    /* eslint-disable camelcase -- status API body uses snake_case */
    mockHttpGet.mockResolvedValue({
      registrationComplete: false,
      inProgress: true,
      device_code: 'dc1',
      user_code: 'WZH-1',
      verification_uri: 'https://example.test/register',
      subscription: {
        message: { plan: { name: '', is_public: true }, is_registered: false },
        status: 200,
      },
    });
    /* eslint-enable camelcase */
    mockHttpPost.mockRejectedValue(
      Object.assign(new Error('Bad Gateway'), {
        body: { message: 'The Wazuh Console is unreachable' },
      }),
    );

    await expect(fetchCtiRegistrationStatus()).rejects.toMatchObject({
      message: 'The Wazuh Console is unreachable',
    });
  });
});

describe('clearCtiRegistration', () => {
  it('asks the server to clear the local registration', async () => {
    mockHttpDelete.mockResolvedValue({ cleared: true });

    await clearCtiRegistration();

    expect(mockHttpDelete).toHaveBeenCalledWith(routes.ctiRegistration);
  });

  it('rejects with the server error', async () => {
    const error = { body: { message: 'Forbidden' } };
    mockHttpDelete.mockRejectedValue(error);

    await expect(clearCtiRegistration()).rejects.toBe(error);
  });
});
