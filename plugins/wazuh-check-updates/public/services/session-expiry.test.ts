import type {
  HttpInterceptController,
  HttpInterceptorResponseError,
} from 'opensearch-dashboards/public';
import { sessionExpiry, sessionExpiryInterceptor } from './session-expiry';

const runResponseError = (status?: number) =>
  sessionExpiryInterceptor.responseError?.(
    {
      error: new Error('request failed'),
      fetchOptions: { path: '/api/test' },
      response: status === undefined ? undefined : ({ status } as Response),
    } as HttpInterceptorResponseError,
    {} as HttpInterceptController,
  );

describe('sessionExpiry', () => {
  beforeEach(() => sessionExpiry.reset());

  it('starts with the session alive', () => {
    expect(sessionExpiry.isExpired()).toBe(false);
  });

  it('marks the session as expired', () => {
    sessionExpiry.markExpired();

    expect(sessionExpiry.isExpired()).toBe(true);
  });
});

describe('sessionExpiryInterceptor', () => {
  beforeEach(() => sessionExpiry.reset());

  it('marks the session as expired on a 401', () => {
    runResponseError(401);

    expect(sessionExpiry.isExpired()).toBe(true);
  });

  it.each([400, 403, 404, 500, 503])(
    'leaves the session alive on a %i',
    status => {
      runResponseError(status);

      expect(sessionExpiry.isExpired()).toBe(false);
    },
  );

  it('leaves the session alive when the request got no response', () => {
    runResponseError();

    expect(sessionExpiry.isExpired()).toBe(false);
  });

  it('passes the error on to the next interceptor', () => {
    // Returning nothing makes core rethrow the error unchanged.
    expect(runResponseError(401)).toBeUndefined();
  });
});
