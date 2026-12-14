import { i18n } from '@osd/i18n';

export const PLUGIN_ID = 'wazuhCheckUpdates';
export const PLUGIN_NAME = 'wazuh_check_updates';

export const SAVED_OBJECT_UPDATES = 'wazuh-check-updates-available-updates';
export const SAVED_OBJECT_USER_PREFERENCES =
  'wazuh-check-updates-user-preferences';

const ctiBasePath = '/api/wazuh-check-updates/cti-registration';
const ctiFeedBasePath = '/api/wazuh-check-updates/cti-feed';
export enum routes {
  /** DELETE clears the registration stored in the indexer. */
  ctiRegistration = `${ctiBasePath}`,
  checkUpdates = '/api/wazuh-check-updates/updates',
  userPreferences = '/api/wazuh-check-updates/user-preferences/me',
  token = `${ctiBasePath}/token`,
  ctiRegistrationStatus = `${ctiBasePath}/status`,
  ctiConsumers = `${ctiBasePath}/consumers`,
  ctiRegistrationPermission = `${ctiBasePath}/permission`,
  ctiFeedContentUpdate = `${ctiFeedBasePath}/update`,
  ctiFeedIndicators = `${ctiFeedBasePath}/indicators`,
}

/** OAuth 2.0 device authorization grant type (RFC 8628) for Wazuh Console token polling. */
export const CTI_OAUTH_DEVICE_GRANT_TYPE =
  'urn:ietf:params:oauth:grant-type:device_code';

const SECONDS_PER_MINUTE = 60;

/** Default poll interval when the device response omits `interval` (RFC 8628 minimum is 5). */
export const CTI_DEFAULT_DEVICE_POLL_INTERVAL_SEC = 5;

/** Seconds added to the poll interval after a `slow_down` response (RFC 8628). */
export const CTI_SLOW_DOWN_EXTRA_INTERVAL_SEC = 5;

/** Minimum clamp for device-token poll interval (seconds). */
export const CTI_MIN_DEVICE_POLL_INTERVAL_SEC = 1;

/** Maximum clamp for device-token poll interval: 24 hours (defensive limit for bogus `interval`). */
export const CTI_MAX_DEVICE_POLL_INTERVAL_SEC = 24 * 60 * SECONDS_PER_MINUTE;

/** Default `expires_in` for the device code when the server omits it (30 min, typical in spec examples). */
export const CTI_DEFAULT_DEVICE_CODE_EXPIRES_IN_SEC = 30 * SECONDS_PER_MINUTE;

/**
 * Seconds a device code stays pending before the registration modal explains what can hold
 * it up: a code not confirmed yet, or the "Deployment already exists" rejection. The Wazuh
 * Console never reports that rejection to the token endpoint, so the help is shown once a
 * normal activation should be done.
 */
export const CTI_PENDING_HELP_DELAY_SEC = 60;

/**
 * Body returned to the browser on successful device-token poll.
 * Upstream `access_token` / `refresh_token` / etc. stay server-side only.
 */
export const CTI_REGISTRATION_COMPLETED_BODY = { success: true } as const;

/** Shown as the `message` of a successful registration status. */
export const CTI_REGISTRATION_SUCCESS_STATUS_MESSAGE = i18n.translate(
  'wazuhCheckUpdates.ctiRegistration.successStatusMessage',
  {
    defaultMessage:
      'This environment is registered for CTI updates. You will be notified about relevant changes when they are available.',
  },
);

/**
 * Wazuh Console, opened in the browser. It belongs to the same CTI
 * environment as {@link WAZUH_CTI_CONSOLE_BASE_URL}: change both together.
 */
export const WAZUH_CTI_CONSOLE_HREF = 'https://console.cloud.wazuh.com';

/** Pages of the Wazuh Console, appended to {@link WAZUH_CTI_CONSOLE_HREF}. */
export const ctiConsolePaths = {
  /** The deployments registered to the organization, with their subscriptions. */
  deployments: '/cti/deployments',
} as const;

/** Public page of the CTI feeds, with the specifications and the plan details of each one. */
export const WAZUH_CTI_FEEDS_HREF = 'https://wazuh.com/cti';

/**
 * Indexer privilege that "Check for updates" needs: the indexer evaluates the content
 * update as the current user.
 */
export const CTI_CONTENT_UPDATE_PRIVILEGE =
  'cluster:admin/content_manager/update/trigger';

/**
 * Default base URL of the Wazuh Cyber Threat Intelligence Console API (server-side OAuth device
 * flow). Overridable with the `wazuh_check_updates.ctiApiUrl` setting.
 */
export const WAZUH_CTI_CONSOLE_BASE_URL = 'https://api.cloud.wazuh.com';

/**
 * Paths appended to {@link WAZUH_CTI_CONSOLE_BASE_URL} (e.g. local Imposter mock).
 * See `docker/imposter/cti/README.md` for the offline mock contract.
 */
export const ctiConsoleApiPaths = {
  environmentsToken: '/api/v1/platform/environments/token',
} as const;

/** Content Manager plugin HTTP path prefix (cluster plugin / Imposter mock). */
const WAZUH_CONTENT_MANAGER_BASE_PATH = '/_plugins/_content_manager';

/**
 * Turns Content Manager `POST …/subscription` into a privilege probe: the OpenSearch
 * security plugin evaluates the action and answers `{ accessAllowed, missingPrivileges }`
 * INSTEAD of executing it, so the call takes no body, has no side effects and always
 * answers HTTP 200 — callers must branch on `accessAllowed`, never on the status code.
 * See wazuh-indexer-plugins#1547.
 */
export const CONTENT_MANAGER_PERMISSION_CHECK_QUERY_PARAM =
  'perform_permission_check';

export const enum contentManagerRoutes {
  subscription = `${WAZUH_CONTENT_MANAGER_BASE_PATH}/subscription`,
  contentUpdate = `${WAZUH_CONTENT_MANAGER_BASE_PATH}/update`,
}

export const enum statusCodes {
  SUCCESS = 200,
  NOT_FOUND = 404,
  /** OAuth terminal errors (access_denied, expired_token, etc.) after device flow. */
  REGISTRATION_FAILED = 460,
}

export const enum ctiContentUpdateReasons {
  NONE = 'none',
  REGISTRATION_CHANGED = 'registration-changed',
  PLAN_NAME_CHANGED = 'plan-name-changed',
}

/**
 * Page of the threat intelligence documentation, relative to the documentation of the version
 * (build the URL with `webDocumentationLink` of the core plugin). The CTI Explorer of the main
 * plugin links the same page (`DOCS_PATHS.ctiExplorer`).
 */
export const CTI_DOCS_PATH = 'wazuh-cti/index.html';

/**
 * Troubleshooting page of the threat intelligence documentation, relative to the documentation
 * of the version (build the URL with `webDocumentationLink` of the core plugin).
 */
export const CTI_TROUBLESHOOTING_DOCS_PATH = 'wazuh-cti/troubleshooting.html';
