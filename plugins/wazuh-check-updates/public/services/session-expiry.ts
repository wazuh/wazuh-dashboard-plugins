import type { HttpInterceptor } from 'opensearch-dashboards/public';

const UNAUTHORIZED = 401;

let expired = false;

/**
 * Whether the session has ended. The security plugin answers a `401` by
 * reloading the page (or redirecting to the logout URL) to send the user to
 * the login page. Once this is set, the timers stop polling and the CTI
 * activation guard lets that page change through without asking.
 */
export const sessionExpiry = {
  isExpired: (): boolean => expired,
  markExpired: (): void => {
    expired = true;
  },
  /** Only for tests: a real page starts again with a fresh module. */
  reset: (): void => {
    expired = false;
  },
};

/**
 * Marks the session as expired on any `401` and passes the error on
 * unchanged. Registered in the plugin's `setup()`: response interceptors run
 * in registration order and the security plugin registers its own in
 * `start()`, so this one runs before the page starts unloading.
 */
export const sessionExpiryInterceptor: HttpInterceptor = {
  responseError: ({ response }) => {
    if (response?.status === UNAUTHORIZED) {
      sessionExpiry.markExpired();
    }
  },
};
