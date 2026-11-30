/*
 * Wazuh app - Wazuh Constants file
 * Copyright (C) 2015-2022 Wazuh, Inc.
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * Find more information about this on the LICENSE file.
 */
import { i18n } from '@osd/i18n';
import path from 'path';
import { version } from '../package.json';
// import { validate as validateNodeCronInterval } from 'node-cron';
import { SettingsValidator } from '../common/services/settings-validator';

// Plugin
export const PLUGIN_VERSION = version;
export const PLUGIN_VERSION_SHORT = version.split('.').splice(0, 2).join('.');
export const PLUGIN_MAJOR_VERSION = version.split('.')[0];

// Index - Wazuh engine/indexer settings located in Indexer management > Settings
export const WAZUH_ENGINE_SETTINGS_INDEX = '.wazuh-settings';

// Index patterns - Wazuh events
export const WAZUH_INDEX_TYPE_EVENTS = 'events';
export const WAZUH_EVENTS_PATTERN = 'wazuh-events-v5*';

// Job - Wazuh initialize
export const WAZUH_PLUGIN_PLATFORM_TEMPLATE_NAME = 'wazuh-kibana';

// Security
export const WAZUH_SECURITY_PLUGIN_OPENSEARCH_DASHBOARDS_SECURITY =
  'OpenSearch Dashboards Security';

export const WAZUH_SECURITY_PLUGINS = [
  WAZUH_SECURITY_PLUGIN_OPENSEARCH_DASHBOARDS_SECURITY,
];

// App configuration
export const WAZUH_CONFIGURATION_CACHE_TIME = 10000; // time in ms;

// Reserved ids for Users/Role mapping
export const WAZUH_API_RESERVED_ID_LOWER_THAN = 100;
export const WAZUH_API_RESERVED_WUI_SECURITY_RULES = [1, 2];
// Server API user the dashboard authenticates with (reserved ID 2)
export const WAZUH_API_INTERNAL_CLIENT_USERNAME = 'wazuh-internal-client';

// Queue
export const WAZUH_QUEUE_CRON_FREQ = '*/15 * * * * *'; // Every 15 seconds

// Wazuh errors
export const WAZUH_ERROR_DAEMONS_NOT_READY = 'ERROR3099';

// Agents
export enum WAZUH_AGENTS_OS_TYPE {
  WINDOWS = 'windows',
  LINUX = 'linux',
  SUNOS = 'sunos',
  DARWIN = 'darwin',
  OTHERS = '',
}

export enum WAZUH_MODULES_ID {
  SECURITY_EVENTS = 'general',
  INTEGRITY_MONITORING = 'fim',
  AMAZON_WEB_SERVICES = 'aws',
  OFFICE_365 = 'office',
  GOOGLE_CLOUD_PLATFORM = 'gcp-audit',
  POLICY_MONITORING = 'pm',
  SECURITY_CONFIGURATION_ASSESSMENT = 'sca',
  AUDITING = 'azure-audit',
  VULNERABILITIES = 'vuls',
  DOCKER = 'docker',
  MITRE_ATTACK = 'mitre',
  PCI_DSS = 'pci',
  HIPAA = 'hipaa',
  NIST_800_53 = 'nist',
  TSC = 'tsc',
  ISO_27001 = 'iso-27001',
  NIS2 = 'nis2',
  VIRUSTOTAL = 'virustotal',
  GDPR = 'gdpr',
  GITHUB = 'github',
}

export enum WAZUH_MENU_TOOLS_SECTIONS_ID {
  API_CONSOLE = 'devTools',
}

export enum WAZUH_MENU_SECURITY_SECTIONS_ID {
  USERS = 'users',
  ROLES = 'roles',
  POLICIES = 'policies',
  ROLES_MAPPING = 'roleMapping',
}

export enum WAZUH_MENU_SETTINGS_SECTIONS_ID {
  SETTINGS = 'settings',
  API_CONFIGURATION = 'api',
  MODULES = 'modules',
  SAMPLE_DATA = 'sample_data',
  CONFIGURATION = 'configuration',
  LOGS = 'logs',
  MISCELLANEOUS = 'miscellaneous',
  ABOUT = 'about',
}

// Wazuh links
export const WAZUH_LINK_GITHUB = 'https://github.com/wazuh';
export const WAZUH_LINK_GOOGLE_GROUPS =
  'https://groups.google.com/forum/#!forum/wazuh';
export const WAZUH_LINK_SLACK = 'https://wazuh.com/community/join-us-on-slack';

export const HEALTH_CHECK = 'health-check';

// Health check
export const HEALTH_CHECK_REDIRECTION_TIME = 300; //ms

// Plugin platform settings
// TODO: remove these platform settings and migrate to the dashboard core
// Default timeFilter set by the app
export const WAZUH_PLUGIN_PLATFORM_SETTING_TIME_FILTER = {
  from: 'now-24h',
  to: 'now',
};
export const PLUGIN_PLATFORM_SETTING_NAME_TIME_FILTER =
  'timepicker:timeDefaults';

// Default maxBuckets set by the app
export const WAZUH_PLUGIN_PLATFORM_SETTING_MAX_BUCKETS = 200000;
export const PLUGIN_PLATFORM_SETTING_NAME_MAX_BUCKETS = 'timeline:max_buckets';

// Default metaFields set by the app
export const WAZUH_PLUGIN_PLATFORM_SETTING_METAFIELDS = ['_source', '_index'];
export const PLUGIN_PLATFORM_SETTING_NAME_METAFIELDS = 'metaFields';

// Logger
export const UI_LOGGER_LEVELS = {
  WARNING: 'WARNING',
  INFO: 'INFO',
  ERROR: 'ERROR',
};

export const UI_TOAST_COLOR = {
  SUCCESS: 'success',
  WARNING: 'warning',
  DANGER: 'danger',
};

// Assets
export const ASSETS_BASE_URL_PREFIX = '/plugins/wazuh/assets/';
export const ASSETS_PUBLIC_URL = '/plugins/wazuh/public/assets/';

// Reports

// Plugin platform
export const PLUGIN_PLATFORM_NAME = 'dashboard';
export const PLUGIN_PLATFORM_INSTALLATION_USER = 'wazuh-dashboard';
export const PLUGIN_PLATFORM_INSTALLATION_USER_GROUP = 'wazuh-dashboard';
export const PLUGIN_PLATFORM_WAZUH_DOCUMENTATION_URL_PATH_UPGRADE_PLATFORM =
  'upgrade-guide';
export const PLUGIN_PLATFORM_WAZUH_DOCUMENTATION_URL_PATH_APP_CONFIGURATION =
  'user-manual/wazuh-dashboard/wazuh-dashboard-configurations.html';

export const PLUGIN_PLATFORM_REQUEST_HEADERS = {
  'osd-xsrf': 'kibana',
};

// Plugin app
export const PLUGIN_APP_NAME = 'Dashboard';

// UI
export const UI_COLOR_STATUS = {
  success: '#007871',
  danger: '#BD271E',
  warning: '#FEC514',
  disabled: '#646A77',
  info: '#6092C0',
  default: '#000000',
} as const;

export const API_NAME_AGENT_STATUS = {
  ACTIVE: 'active',
  DISCONNECTED: 'disconnected',
  PENDING: 'pending',
  NEVER_CONNECTED: 'never_connected',
} as const;

export const UI_COLOR_AGENT_STATUS = {
  [API_NAME_AGENT_STATUS.ACTIVE]: UI_COLOR_STATUS.success,
  [API_NAME_AGENT_STATUS.DISCONNECTED]: UI_COLOR_STATUS.danger,
  [API_NAME_AGENT_STATUS.PENDING]: UI_COLOR_STATUS.warning,
  [API_NAME_AGENT_STATUS.NEVER_CONNECTED]: UI_COLOR_STATUS.disabled,
  default: UI_COLOR_STATUS.default,
} as const;

export const UI_LABEL_NAME_AGENT_STATUS = {
  [API_NAME_AGENT_STATUS.ACTIVE]: i18n.translate(
    'wazuhCore.agentStatus.label.active',
    {
      defaultMessage: 'Active',
    },
  ),
  [API_NAME_AGENT_STATUS.DISCONNECTED]: i18n.translate(
    'wazuhCore.agentStatus.label.disconnected',
    {
      defaultMessage: 'Disconnected',
    },
  ),
  [API_NAME_AGENT_STATUS.PENDING]: i18n.translate(
    'wazuhCore.agentStatus.label.pending',
    {
      defaultMessage: 'Pending',
    },
  ),
  [API_NAME_AGENT_STATUS.NEVER_CONNECTED]: i18n.translate(
    'wazuhCore.agentStatus.label.neverConnected',
    { defaultMessage: 'Never connected' },
  ),
  default: i18n.translate('wazuhCore.agentStatus.label.unknown', {
    defaultMessage: 'Unknown',
  }),
} as const;

export const UI_ORDER_AGENT_STATUS = [
  API_NAME_AGENT_STATUS.ACTIVE,
  API_NAME_AGENT_STATUS.DISCONNECTED,
  API_NAME_AGENT_STATUS.PENDING,
  API_NAME_AGENT_STATUS.NEVER_CONNECTED,
];

// Agent status codes (`status_code`) as the server defines them in the
// `agent_status_code_t` enum of `src/shared/include/wazuhdb_op.h`. Code 5 is the
// `RESET_BY_MANAGER` code of 4.x servers, kept because their databases may still hold
// it. Code 6 (`CONNECTION_CLOSED`) is set when a 4.x agent connected over TCP closes
// its connection without a shutdown message.
// STATUS_LABEL is the short reason shown for disconnected agents.

export const AGENT_STATUS_CODE = [
  {
    STATUS_CODE: 0,
    STATUS_LABEL: i18n.translate(
      'wazuhCore.agentStatus.statusCode.connectedLabel',
      {
        defaultMessage: 'Connected',
      },
    ),
    STATUS_DESCRIPTION: i18n.translate(
      'wazuhCore.agentStatus.statusCode.connected',
      {
        defaultMessage: 'Agent is connected',
      },
    ),
  },
  {
    STATUS_CODE: 1,
    STATUS_LABEL: i18n.translate(
      'wazuhCore.agentStatus.statusCode.invalidVersionLabel',
      {
        defaultMessage: 'Invalid version',
      },
    ),
    STATUS_DESCRIPTION: i18n.translate(
      'wazuhCore.agentStatus.statusCode.invalidVersion',
      {
        defaultMessage: 'Invalid agent version',
      },
    ),
  },
  {
    STATUS_CODE: 2,
    STATUS_LABEL: i18n.translate(
      'wazuhCore.agentStatus.statusCode.versionErrorLabel',
      {
        defaultMessage: 'Version error',
      },
    ),
    STATUS_DESCRIPTION: i18n.translate(
      'wazuhCore.agentStatus.statusCode.versionError',
      {
        defaultMessage: 'Error retrieving version',
      },
    ),
  },
  {
    STATUS_CODE: 3,
    STATUS_LABEL: i18n.translate(
      'wazuhCore.agentStatus.statusCode.shutdownLabel',
      {
        defaultMessage: 'Stopped',
      },
    ),
    STATUS_DESCRIPTION: i18n.translate(
      'wazuhCore.agentStatus.statusCode.shutdown',
      {
        defaultMessage: 'Shutdown message received',
      },
    ),
  },
  {
    STATUS_CODE: 4,
    STATUS_LABEL: i18n.translate(
      'wazuhCore.agentStatus.statusCode.keepaliveTimeoutLabel',
      {
        defaultMessage: 'No keepalive',
      },
    ),
    STATUS_DESCRIPTION: i18n.translate(
      'wazuhCore.agentStatus.statusCode.keepaliveTimeout',
      {
        defaultMessage: 'Disconnected because no keepalive received',
      },
    ),
  },
  {
    STATUS_CODE: 5,
    STATUS_LABEL: i18n.translate(
      'wazuhCore.agentStatus.statusCode.connectionResetLabel',
      {
        defaultMessage: 'Manager reset',
      },
    ),
    STATUS_DESCRIPTION: i18n.translate(
      'wazuhCore.agentStatus.statusCode.connectionReset',
      {
        defaultMessage: 'Connection reset by manager',
      },
    ),
  },
  {
    STATUS_CODE: 6,
    STATUS_LABEL: i18n.translate(
      'wazuhCore.agentStatus.statusCode.connectionClosedLabel',
      {
        defaultMessage: 'Connection closed',
      },
    ),
    STATUS_DESCRIPTION: i18n.translate(
      'wazuhCore.agentStatus.statusCode.connectionClosed',
      {
        defaultMessage: 'Connection closed without a shutdown message',
      },
    ),
  },
];

// Documentation
export const DOCUMENTATION_WEB_BASE_URL = 'https://documentation.wazuh.com';

// Default Elasticsearch user name context
export const ELASTIC_NAME = 'elastic';

// Default Wazuh indexer name
export const WAZUH_INDEXER_NAME = 'indexer';

// Not timeFieldName on index pattern
export const NOT_TIME_FIELD_NAME_INDEX_PATTERN =
  'not_time_field_name_index_pattern';

export enum EConfigurationProviders {
  INITIALIZER_CONTEXT = 'initializerContext',
  PLUGIN_UI_SETTINGS = 'uiSettings',
}

// Plugin settings
export enum SettingCategory {
  GENERAL,
  HEALTH_CHECK,
  SECURITY,
  CUSTOMIZATION,
  API_CONNECTION,
  REPORTING,
  SERVER_MANAGEMENT,
}

type TPluginSettingOptionsTextArea = {
  maxRows?: number;
  minRows?: number;
  maxLength?: number;
};

type TPluginSettingOptionsSelect = {
  select: { text: string; value: any }[];
};

type TPluginSettingOptionsEditor = {
  editor: {
    language: string;
  };
};

type TPluginSettingOptionsFile = {
  file: {
    type: 'image';
    extensions?: string[];
    size?: {
      maxBytes?: number;
      minBytes?: number;
    };
    recommended?: {
      dimensions?: {
        width: number;
        height: number;
        unit: string;
      };
    };
    store?: {
      relativePathFileSystem: string;
      filename: string;
      resolveStaticURL: (filename: string) => string;
    };
  };
};

type TPluginSettingOptionsNumber = {
  number: {
    min?: number;
    max?: number;
    integer?: boolean;
  };
};

type TPluginSettingOptionsSwitch = {
  switch: {
    values: {
      disabled: { label?: string; value: any };
      enabled: { label?: string; value: any };
    };
  };
};

export enum EpluginSettingType {
  text = 'text',
  textarea = 'textarea',
  switch = 'switch',
  number = 'number',
  editor = 'editor',
  select = 'select',
  filepicker = 'filepicker',
  password = 'password',
  arrayOf = 'arrayOf',
  custom = 'custom',
  objectOf = 'objectOf',
}

export interface TPluginSettingOptionsObjectOf {
  /* eslint-disable no-use-before-define */
  objectOf: Record<string, TPluginSetting>;
}

interface TPluginSettingOptionsArrayOf {
  arrayOf: TPluginSetting;
}

type TPlugingSettingOptions =
  | TPluginSettingOptionsTextArea
  | TPluginSettingOptionsSelect
  | TPluginSettingOptionsEditor
  | TPluginSettingOptionsFile
  | TPluginSettingOptionsNumber
  | TPluginSettingOptionsSwitch
  | TPluginSettingOptionsObjectOf
  | TPluginSettingOptionsArrayOf;

export interface TPluginSetting {
  // Define the text displayed in the UI.
  title: string;
  // Description.
  description: string;
  // Category.
  category: SettingCategory;
  // Type.
  type: EpluginSettingType;
  source: EConfigurationProviders;
  options?: TPlugingSettingOptions;
  // Default value.
  defaultValue: any;
  validate?: (value: any) => string | undefined;
}

export const PLUGIN_SETTINGS: Record<string, TPluginSetting> = {
  'enrollment.dns': {
    title: i18n.translate('wazuhCore.settings.enrollmentDns.title', {
      defaultMessage: 'Enrollment DNS',
    }),
    description: i18n.translate(
      'wazuhCore.settings.enrollmentDns.description',
      {
        defaultMessage:
          'Specifies the Wazuh registration server, used for the agent enrollment.',
      },
    ),
    source: EConfigurationProviders.PLUGIN_UI_SETTINGS,
    category: SettingCategory.SERVER_MANAGEMENT,
    type: EpluginSettingType.text,
    defaultValue: '',
    validate: SettingsValidator.compose(
      SettingsValidator.isString,
      SettingsValidator.serverEndpointAddress,
    ),
  },
  /* The port and the path prefix are stored apart from the address rather than
  folded into `enrollment.dns`: the agent takes them as one endpoint string, but
  keeping them separate is what lets each keep its own validation -- the address
  stays a hostname/FQDN/IP, which a combined value could no longer be checked
  as. The deploy wizard joins the three when it generates the command. */
  'enrollment.port': {
    title: i18n.translate('wazuhCore.settings.enrollmentPort.title', {
      defaultMessage: 'Enrollment port',
    }),
    description: i18n.translate(
      'wazuhCore.settings.enrollmentPort.description',
      {
        defaultMessage:
          'Specifies the port of the Wazuh registration server, used for the agent enrollment. Leave empty to use the agent default (1517).',
      },
    ),
    source: EConfigurationProviders.PLUGIN_UI_SETTINGS,
    category: SettingCategory.SERVER_MANAGEMENT,
    type: EpluginSettingType.text,
    defaultValue: '',
    validate: SettingsValidator.compose(
      SettingsValidator.isString,
      SettingsValidator.serverEndpointPort,
    ),
  },
  'enrollment.path': {
    title: i18n.translate('wazuhCore.settings.enrollmentPath.title', {
      defaultMessage: 'Enrollment path prefix',
    }),
    description: i18n.translate(
      'wazuhCore.settings.enrollmentPath.description',
      {
        defaultMessage:
          "Specifies the path prefix the agent prepends to every request sent to the Wazuh server. It must match the server's global prefix. Leave empty to use the agent default (/wazuh-manager/).",
      },
    ),
    source: EConfigurationProviders.PLUGIN_UI_SETTINGS,
    category: SettingCategory.SERVER_MANAGEMENT,
    type: EpluginSettingType.text,
    defaultValue: '',
    validate: SettingsValidator.compose(
      SettingsValidator.isString,
      SettingsValidator.serverEndpointPathPrefix,
    ),
  },
  hosts: {
    title: i18n.translate('wazuhCore.settings.hosts.title', {
      defaultMessage: 'Server hosts',
    }),
    description: i18n.translate('wazuhCore.settings.hosts.description', {
      defaultMessage: 'Configure the API connections.',
    }),
    source: EConfigurationProviders.INITIALIZER_CONTEXT,
    category: SettingCategory.API_CONNECTION,
    type: EpluginSettingType.objectOf,
    defaultValue: [],
    options: {
      objectOf: {
        url: {
          title: i18n.translate('wazuhCore.settings.hosts.url.title', {
            defaultMessage: 'URL',
          }),
          description: i18n.translate(
            'wazuhCore.settings.hosts.url.description',
            {
              defaultMessage: 'Server URL address',
            },
          ),
          type: EpluginSettingType.text,
          defaultValue: 'https://localhost',
          validate: SettingsValidator.compose(
            SettingsValidator.isString,
            SettingsValidator.isNotEmptyString,
          ),
        },
        port: {
          title: i18n.translate('wazuhCore.settings.hosts.port.title', {
            defaultMessage: 'Port',
          }),
          description: i18n.translate(
            'wazuhCore.settings.hosts.port.description',
            {
              defaultMessage: 'Port',
            },
          ),
          type: EpluginSettingType.number,
          defaultValue: 55000,
          options: {
            number: {
              min: 1,
              max: 65535,
              integer: true,
            },
          },
        },
        username: {
          title: i18n.translate('wazuhCore.settings.hosts.username.title', {
            defaultMessage: 'Username',
          }),
          description: i18n.translate(
            'wazuhCore.settings.hosts.username.description',
            {
              defaultMessage: 'Server API username',
            },
          ),
          type: EpluginSettingType.text,
          defaultValue: WAZUH_API_INTERNAL_CLIENT_USERNAME,
          validate: SettingsValidator.compose(
            SettingsValidator.isString,
            SettingsValidator.isNotEmptyString,
            SettingsValidator.hasMinimumCharacters(4),
            SettingsValidator.hasMaximumCharacters(64),
          ),
        },
        password: {
          title: i18n.translate('wazuhCore.settings.hosts.password.title', {
            defaultMessage: 'Password',
          }),
          description: i18n.translate(
            'wazuhCore.settings.hosts.password.description',
            {
              defaultMessage: "User's Password",
            },
          ),
          type: EpluginSettingType.password,
          defaultValue: 'wazuh-internal-client',
          validate: SettingsValidator.compose(
            SettingsValidator.isString,
            SettingsValidator.isNotEmptyString,
            // https://github.com/wazuh/wazuh/blob/main/framework/wazuh/security.py#L176
            // SettingsValidator.hasMaximumCharacters(8), // Disabled because the wazuh user has the as password 'wazuh' that has less than 8 characters
            // password validation https://github.com/wazuh/wazuh/blob/main/framework/wazuh/security.py#L22
            SettingsValidator.hasMaximumCharacters(64),
          ),
        },
        run_as: {
          title: i18n.translate('wazuhCore.settings.hosts.runAs.title', {
            defaultMessage: 'Run as',
          }),
          description: i18n.translate(
            'wazuhCore.settings.hosts.runAs.description',
            {
              defaultMessage: 'Use the authentication context.',
            },
          ),
          type: EpluginSettingType.switch,
          defaultValue: true,
          options: {
            switch: {
              values: {
                disabled: { label: 'false', value: false },
                enabled: { label: 'true', value: true },
              },
            },
          },
          validate: SettingsValidator.isBoolean,
        },
        key: {
          title: i18n.translate('wazuhCore.settings.hosts.key.title', {
            defaultMessage: 'Key',
          }),
          description: i18n.translate(
            'wazuhCore.settings.hosts.key.description',
            {
              defaultMessage:
                'Path to the SSL/TLS private key file for the API connection.',
            },
          ),
          type: EpluginSettingType.text,
          defaultValue: '',
          validate: SettingsValidator.isString,
        },
        cert: {
          title: i18n.translate('wazuhCore.settings.hosts.cert.title', {
            defaultMessage: 'Certificate',
          }),
          description: i18n.translate(
            'wazuhCore.settings.hosts.cert.description',
            {
              defaultMessage:
                'Path to the SSL/TLS certificate file for the API connection.',
            },
          ),
          type: EpluginSettingType.text,
          defaultValue: '',
          validate: SettingsValidator.isString,
        },
        ca: {
          title: i18n.translate('wazuhCore.settings.hosts.ca.title', {
            defaultMessage: 'CA Certificate',
          }),
          description: i18n.translate(
            'wazuhCore.settings.hosts.ca.description',
            {
              defaultMessage:
                'Path to the CA certificate file for SSL/TLS verification.',
            },
          ),
          type: EpluginSettingType.text,
          defaultValue: '',
          validate: SettingsValidator.isString,
        },
      },
    },
  },
  'check_updates.enabled': {
    title: i18n.translate('wazuhCore.settings.checkUpdatesEnabled.title', {
      defaultMessage: 'Check for updates',
    }),
    description: i18n.translate(
      'wazuhCore.settings.checkUpdatesEnabled.description',
      {
        defaultMessage:
          'When on, the available updates are checked and the update notifications are shown. When off, no check is done.',
      },
    ),
    source: EConfigurationProviders.PLUGIN_UI_SETTINGS,
    category: SettingCategory.GENERAL,
    type: EpluginSettingType.switch,
    defaultValue: false,
    validate: SettingsValidator.isBoolean,
  },
  healthCheckCertificateExpiryWarningDays: {
    title: i18n.translate(
      'wazuhCore.settings.healthCheckCertificateExpiryWarningDays.title',
      {
        defaultMessage: 'Certificate expiration warning',
      },
    ),
    description: i18n.translate(
      'wazuhCore.settings.healthCheckCertificateExpiryWarningDays.description',
      {
        defaultMessage:
          'Days before a server certificate expires at which the health check reports a warning.',
      },
    ),
    source: EConfigurationProviders.INITIALIZER_CONTEXT,
    category: SettingCategory.HEALTH_CHECK,
    type: EpluginSettingType.number,
    defaultValue: 30,
    options: {
      number: {
        min: 1,
        integer: true,
      },
    },
    validate: SettingsValidator.number({
      min: 1,
      integer: true,
    }),
  },
  healthCheckCertificateExpiryCriticalDays: {
    title: i18n.translate(
      'wazuhCore.settings.healthCheckCertificateExpiryCriticalDays.title',
      {
        defaultMessage: 'Certificate expiration error',
      },
    ),
    description: i18n.translate(
      'wazuhCore.settings.healthCheckCertificateExpiryCriticalDays.description',
      {
        defaultMessage:
          'Days before a server certificate expires at which the health check reports an error. Must be lower than the warning value.',
      },
    ),
    source: EConfigurationProviders.INITIALIZER_CONTEXT,
    category: SettingCategory.HEALTH_CHECK,
    type: EpluginSettingType.number,
    defaultValue: 7,
    options: {
      number: {
        min: 1,
        integer: true,
      },
    },
    validate: SettingsValidator.number({
      min: 1,
      integer: true,
    }),
  },
  timeout: {
    title: i18n.translate('wazuhCore.settings.timeout.title', {
      defaultMessage: 'Request timeout',
    }),
    description: i18n.translate('wazuhCore.settings.timeout.description', {
      defaultMessage:
        'Maximum time, in milliseconds, the app will wait for an API response when making requests to it. It will be ignored if the value is set under 1500 milliseconds.',
    }),
    source: EConfigurationProviders.PLUGIN_UI_SETTINGS,
    category: SettingCategory.SERVER_MANAGEMENT,
    type: EpluginSettingType.number,
    defaultValue: 20000,
    options: {
      number: {
        min: 1500,
        integer: true,
      },
    },
  },
  'reports.csv.maxRows': {
    title: i18n.translate('wazuhCore.settings.reportsCsvMaxRows.title', {
      defaultMessage: 'Maximum rows in CSV reports',
    }),
    description: i18n.translate(
      'wazuhCore.settings.reportsCsvMaxRows.description',
      {
        defaultMessage:
          'Maximum number of rows included in CSV reports. Reports exceeding this value will be truncated. Increasing this value above 10,000 rows may cause performance issues — you will also need to raise the "index.max_result_window" setting on your indices.',
      },
    ),
    source: EConfigurationProviders.PLUGIN_UI_SETTINGS,
    category: SettingCategory.REPORTING,
    type: EpluginSettingType.number,
    defaultValue: 10000,
    options: {
      number: {
        min: 0,
        integer: true,
      },
    },
    validate: function (value) {
      return SettingsValidator.number(this.options?.number)(value);
    },
  },
};

export type TPluginSettingKey = keyof typeof PLUGIN_SETTINGS;

export enum HTTP_STATUS_CODES {
  CONTINUE = 100,
  SWITCHING_PROTOCOLS = 101,
  PROCESSING = 102,
  OK = 200,
  CREATED = 201,
  ACCEPTED = 202,
  NON_AUTHORITATIVE_INFORMATION = 203,
  NO_CONTENT = 204,
  RESET_CONTENT = 205,
  PARTIAL_CONTENT = 206,
  MULTI_STATUS = 207,
  MULTIPLE_CHOICES = 300,
  MOVED_PERMANENTLY = 301,
  MOVED_TEMPORARILY = 302,
  SEE_OTHER = 303,
  NOT_MODIFIED = 304,
  USE_PROXY = 305,
  TEMPORARY_REDIRECT = 307,
  PERMANENT_REDIRECT = 308,
  BAD_REQUEST = 400,
  UNAUTHORIZED = 401,
  PAYMENT_REQUIRED = 402,
  FORBIDDEN = 403,
  NOT_FOUND = 404,
  METHOD_NOT_ALLOWED = 405,
  NOT_ACCEPTABLE = 406,
  PROXY_AUTHENTICATION_REQUIRED = 407,
  REQUEST_TIMEOUT = 408,
  CONFLICT = 409,
  GONE = 410,
  LENGTH_REQUIRED = 411,
  PRECONDITION_FAILED = 412,
  REQUEST_TOO_LONG = 413,
  REQUEST_URI_TOO_LONG = 414,
  UNSUPPORTED_MEDIA_TYPE = 415,
  REQUESTED_RANGE_NOT_SATISFIABLE = 416,
  EXPECTATION_FAILED = 417,
  IM_A_TEAPOT = 418,
  INSUFFICIENT_SPACE_ON_RESOURCE = 419,
  METHOD_FAILURE = 420,
  MISDIRECTED_REQUEST = 421,
  UNPROCESSABLE_ENTITY = 422,
  LOCKED = 423,
  FAILED_DEPENDENCY = 424,
  PRECONDITION_REQUIRED = 428,
  TOO_MANY_REQUESTS = 429,
  REQUEST_HEADER_FIELDS_TOO_LARGE = 431,
  UNAVAILABLE_FOR_LEGAL_REASONS = 451,
  INTERNAL_SERVER_ERROR = 500,
  NOT_IMPLEMENTED = 501,
  BAD_GATEWAY = 502,
  SERVICE_UNAVAILABLE = 503,
  GATEWAY_TIMEOUT = 504,
  HTTP_VERSION_NOT_SUPPORTED = 505,
  INSUFFICIENT_STORAGE = 507,
  NETWORK_AUTHENTICATION_REQUIRED = 511,
}

// Search bar

// This limits the results in the API request
export const SEARCH_BAR_WQL_VALUE_SUGGESTIONS_COUNT = 30;
// This limits the suggestions for the token of type value displayed in the search bar
export const SEARCH_BAR_WQL_VALUE_SUGGESTIONS_DISPLAY_COUNT = 10;
/* Time in milliseconds to debounce the analysis of search bar. This mitigates some problems related
to changes running in parallel */
export const SEARCH_BAR_DEBOUNCE_UPDATE_TIME = 400;

// Plugin settings
export const WAZUH_CORE_ENCRYPTION_PASSWORD = 'secretencryptionkey!';

// Configuration backend service
export const WAZUH_CORE_CONFIGURATION_INSTANCE = 'wazuh-dashboard';
export const WAZUH_CORE_CONFIGURATION_CACHE_SECONDS = 10;

// API connection permissions
export const WAZUH_ROLE_ADMINISTRATOR_ID = 1;

// ID used to refer the createOsdUrlStateStorage state
export const OSD_URL_STATE_STORAGE_ID = 'state:storeInSessionStorage';

// TODO: review if required
// uiSettings

export const ENROLLMENT_DNS = 'enrollment.dns';
export const ENROLLMENT_PORT = 'enrollment.port';
export const ENROLLMENT_PATH = 'enrollment.path';
export const ENROLLMENT_PASSWORD = 'enrollment.password';
export const CHECK_UPDATES_ENABLED = 'check_updates.enabled';
export const REQUEST_TIMEOUT = 'timeout';
