/* eslint-disable camelcase -- OAuth device authorization fields keep their API names */
jest.mock('../plugin-services', () => ({
  getCore: jest.fn(),
}));

import moment from 'moment';
import { getCore } from '../plugin-services';
import { ctiFlowState } from './cti-flow-state';
import {
  describeCancelledCtiActivation,
  getPendingCtiActivation,
  notifyCtiActivationCancelled,
  rememberCtiActivationCancelledOnUnload,
  takeCtiActivationCancelledOnUnload,
} from './cti-cancelled-activation';

const addInfo = jest.fn();

describe('cancelled CTI activation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    ctiFlowState.reset();
    window.sessionStorage.clear();
    (getCore as jest.Mock).mockReturnValue({
      notifications: { toasts: { addInfo } },
    });
  });

  test('reads the pending code and when it expires', () => {
    expect(getPendingCtiActivation()).toBeNull();

    ctiFlowState.setDeviceCode('dc-1');
    ctiFlowState.setDeviceAuthLinks({
      user_code: 'ABC123',
      verification_uri: 'https://example.test/act',
      verification_uri_complete: 'https://example.test/act?user_code=ABC123',
    });
    ctiFlowState.setDeviceAuthExpiry(600);

    const pending = getPendingCtiActivation();
    expect(pending?.userCode).toBe('ABC123');
    expect(pending?.expiresAtMs).toBeGreaterThan(Date.now());
  });

  test('says the code stays valid in the Wazuh Console until it expires', () => {
    const expiresAtMs = Date.now() + 10 * 60 * 1000;

    const text = describeCancelledCtiActivation({
      userCode: 'ABC123',
      expiresAtMs,
    });

    expect(text).toContain('ABC123');
    expect(text).toContain(
      `stays valid in the Wazuh Console until ${moment(expiresAtMs).format(
        'LT',
      )}`,
    );
    expect(text).toContain('click Register before');
    expect(
      describeCancelledCtiActivation({ userCode: 'ABC123', expiresAtMs: null }),
    ).toContain('until it expires');
  });

  test('reports a cancel left by a page unload once', () => {
    const activation = {
      userCode: 'ABC123',
      expiresAtMs: Date.now() + 60 * 1000,
    };
    rememberCtiActivationCancelledOnUnload(activation);

    expect(takeCtiActivationCancelledOnUnload()).toEqual(activation);
    expect(takeCtiActivationCancelledOnUnload()).toBeNull();
  });

  test('forgets a cancel whose code already expired', () => {
    rememberCtiActivationCancelledOnUnload({
      userCode: 'ABC123',
      expiresAtMs: Date.now() - 1000,
    });

    expect(takeCtiActivationCancelledOnUnload()).toBeNull();
  });

  test('keeps nothing when no activation was pending', () => {
    rememberCtiActivationCancelledOnUnload(null);

    expect(window.sessionStorage.length).toBe(0);
  });

  test('tells the user the registration was cancelled', () => {
    notifyCtiActivationCancelled({ userCode: 'ABC123', expiresAtMs: null });
    notifyCtiActivationCancelled(
      { userCode: 'ABC123', expiresAtMs: null },
      { onPageLeave: true },
    );
    notifyCtiActivationCancelled(null);

    expect(addInfo).toHaveBeenCalledTimes(2);
    expect(addInfo.mock.calls[0][0].title).toBe('Registration cancelled');
    expect(addInfo.mock.calls[1][0].title).toBe(
      'The registration was cancelled when you left the page',
    );
    expect(addInfo.mock.calls[0][0].text).toContain('ABC123');
  });
});
