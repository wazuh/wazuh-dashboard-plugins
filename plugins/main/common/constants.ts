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
import { version } from '../package.json';
import { i18n } from '@osd/i18n';

// Plugin
export const PLUGIN_VERSION = version;
export const PLUGIN_VERSION_SHORT = version.split('.').splice(0, 2).join('.');
export const PLUGIN_MAJOR_VERSION = version.split('.')[0];

// MITRE ATT&CK
/** Tactic name field on a findings/events document. Selection keys on the tactic name, never its id. */
export const MITRE_TACTIC_NAME_FIELD = 'wazuh.rule.mitre.tactic.name';

// Index - Wazuh engine/indexer settings located in Indexer management > Settings
export const WAZUH_ENGINE_SETTINGS_INDEX = '.wazuh-settings';
export const WAZUH_DISABLED_SETTING_INDEX_RAW_EVENTS = 'index-raw-events';

// Index patterns - Wazuh events (previously alerts)
export const WAZUH_INDEX_TYPE_EVENTS = 'events';
export const WAZUH_EVENTS_PATTERN = 'wazuh-events-v5*';

// Index patterns - Wazuh findings
export const WAZUH_INDEX_TYPE_FINDINGS = 'findings';
export const WAZUH_FINDINGS_PATTERN = 'wazuh-findings-v5*';
export const HEALTH_CHECK_TASK_INDEX_PATTERN_FINDINGS =
  'index-pattern:findings';

// Job - Wazuh metrics agents
export const WAZUH_INDEX_TYPE_METRICS_AGENTS = 'metrics-agents';
export const WAZUH_METRICS_AGENTS_PATTERN = 'wazuh-metrics-agents*';

// Job - Wazuh metrics comms
export const WAZUH_INDEX_TYPE_METRICS_COMMS = 'metrics-comms';
export const WAZUH_METRICS_COMMS_PATTERN = 'wazuh-metrics-comms-v4*';

// Job - Wazuh metrics normalization
export const WAZUH_INDEX_TYPE_METRICS_NORMALIZATION = 'metrics-normalization';
export const WAZUH_METRICS_NORMALIZATION_PATTERN =
  'wazuh-metrics-normalization*';

// Wazuh vulnerabilities
export const WAZUH_VULNERABILITIES_PATTERN = 'wazuh-states-vulnerabilities*';
export const WAZUH_INDEX_TYPE_VULNERABILITIES = 'vulnerabilities';
export const VULNERABILITY_IMPLICIT_CLUSTER_MODE_FILTER = 'wazuh.cluster.name';

// Wazuh states index types
export const WAZUH_INDEX_TYPE_STATES_VULNERABILITIES = 'states-vulnerabilities';
export const WAZUH_INDEX_TYPE_STATES_FIM = 'states-fim';
export const WAZUH_INDEX_TYPE_STATES_FIM_FILES = 'states-fim-files';
export const WAZUH_INDEX_TYPE_STATES_FIM_REGISTRIES_KEYS =
  'states-fim-registries-keys';
export const WAZUH_INDEX_TYPE_STATES_FIM_REGISTRIES_VALUES =
  'states-fim-registries-values';
export const WAZUH_INDEX_TYPE_STATES_INVENTORY = 'states-inventory';
export const WAZUH_INDEX_TYPE_STATES_INVENTORY_SYSTEM =
  'states-inventory-system';
export const WAZUH_INDEX_TYPE_STATES_INVENTORY_HARDWARE =
  'states-inventory-hardware';
export const WAZUH_INDEX_TYPE_STATES_INVENTORY_NETWORKS =
  'states-inventory-networks';
export const WAZUH_INDEX_TYPE_STATES_INVENTORY_PACKAGES =
  'states-inventory-packages';
export const WAZUH_INDEX_TYPE_STATES_INVENTORY_PORTS = 'states-inventory-ports';
export const WAZUH_INDEX_TYPE_STATES_INVENTORY_PROCESSES =
  'states-inventory-processes';
export const WAZUH_INDEX_TYPE_STATES_INVENTORY_PROTOCOLS =
  'states-inventory-protocols';
export const WAZUH_INDEX_TYPE_STATES_INVENTORY_USERS = 'states-inventory-users';
export const WAZUH_INDEX_TYPE_STATES_INVENTORY_GROUPS =
  'states-inventory-groups';
export const WAZUH_INDEX_TYPE_STATES_INVENTORY_SERVICES =
  'states-inventory-services';
export const WAZUH_INDEX_TYPE_STATES_INVENTORY_INTERFACES =
  'states-inventory-interfaces';
export const WAZUH_INDEX_TYPE_STATES_INVENTORY_HOTFIXES =
  'states-inventory-hotfixes';
export const WAZUH_INDEX_TYPE_STATES_INVENTORY_BROWSER_EXTENSIONS =
  'states-inventory-browser-extensions';
export const WAZUH_INDEX_TYPE_STATES_SCA = 'states-sca';
export const WAZUH_INDEX_TYPE_EVENTS_ACCESS_MANAGEMENT =
  'events-access-management';
export const WAZUH_INDEX_TYPE_EVENTS_APPLICATIONS = 'events-applications';
export const WAZUH_INDEX_TYPE_EVENTS_CLOUD_SERVICES = 'events-cloud-services';
export const WAZUH_INDEX_TYPE_EVENTS_NETWORK_ACTIVITY =
  'events-network-activity';
export const WAZUH_INDEX_TYPE_EVENTS_OTHER = 'events-other';
export const WAZUH_INDEX_TYPE_EVENTS_SECURITY = 'events-security';
export const WAZUH_INDEX_TYPE_EVENTS_SYSTEM_ACTIVITY = 'events-system-activity';
export const WAZUH_INDEX_TYPE_FINDINGS_ACCESS_MANAGEMENT =
  'findings-access-management';
export const WAZUH_INDEX_TYPE_FINDINGS_APPLICATIONS = 'findings-applications';
export const WAZUH_INDEX_TYPE_FINDINGS_CLOUD_SERVICES =
  'findings-cloud-services';
export const WAZUH_INDEX_TYPE_FINDINGS_NETWORK_ACTIVITY =
  'findings-network-activity';
export const WAZUH_INDEX_TYPE_FINDINGS_OTHER = 'findings-other';
export const WAZUH_INDEX_TYPE_FINDINGS_SECURITY = 'findings-security';
export const WAZUH_INDEX_TYPE_FINDINGS_SYSTEM_ACTIVITY =
  'findings-system-activity';

// FIM
export const WAZUH_FIM_PATTERN = 'wazuh-states-fim*';
export const WAZUH_FIM_FILES_PATTERN = 'wazuh-states-fim-files*';
export const WAZUH_FIM_REGISTRY_KEYS_PATTERN =
  'wazuh-states-fim-registry-keys*';
export const WAZUH_FIM_REGISTRY_VALUES_PATTERN =
  'wazuh-states-fim-registry-values*';

// SCA
export const WAZUH_SCA_PATTERN = 'wazuh-states-sca*';

// Agent statistics reported by the agent and persisted by the server
export const WAZUH_AGENT_STATS_PATTERN = 'wazuh-agent-stats*';

// System inventory
export const WAZUH_IT_HYGIENE_PATTERN = 'wazuh-states-inventory*';
export const WAZUH_IT_HYGIENE_HARDWARE_PATTERN =
  'wazuh-states-inventory-hardware*';
export const WAZUH_IT_HYGIENE_HOTFIXES_PATTERN =
  'wazuh-states-inventory-hotfixes*';
export const WAZUH_IT_HYGIENE_INTERFACES_PATTERN =
  'wazuh-states-inventory-interfaces*';
export const WAZUH_IT_HYGIENE_NETWORKS_PATTERN =
  'wazuh-states-inventory-networks*';
export const WAZUH_IT_HYGIENE_PACKAGES_PATTERN =
  'wazuh-states-inventory-packages*';
export const WAZUH_IT_HYGIENE_PORTS_PATTERN = 'wazuh-states-inventory-ports*';
export const WAZUH_IT_HYGIENE_PROCESSES_PATTERN =
  'wazuh-states-inventory-processes*';
export const WAZUH_IT_HYGIENE_PROTOCOLS_PATTERN =
  'wazuh-states-inventory-protocols*';
export const WAZUH_IT_HYGIENE_SYSTEM_PATTERN = 'wazuh-states-inventory-system*';
export const WAZUH_IT_HYGIENE_USERS_PATTERN = 'wazuh-states-inventory-users*';
export const WAZUH_IT_HYGIENE_GROUPS_PATTERN = 'wazuh-states-inventory-groups*';
export const WAZUH_IT_HYGIENE_SERVICES_PATTERN =
  'wazuh-states-inventory-services*';
export const WAZUH_IT_HYGIENE_BROWSER_EXTENSIONS_PATTERN =
  'wazuh-states-inventory-browser-extensions*';
export const WAZUH_ACTIVE_RESPONSES_PATTERN = 'wazuh-active-responses*';

// Agent configuration reported by the agent through the manager's /config endpoint
export const WAZUH_AGENT_CONFIG_PATTERN = 'wazuh-agent-config*';

// Index patterns - Events
export const WAZUH_EVENTS_SYSTEM_ACTIVITY_PATTERN =
  'wazuh-events-v5-system-activity*';
export const HEALTH_CHECK_TASK_INDEX_PATTERN_EVENTS_SYSTEM_ACTIVITY =
  'index-pattern:events-system-activity';
export const WAZUH_EVENTS_SECURITY_PATTERN = 'wazuh-events-v5-security*';
export const HEALTH_CHECK_TASK_INDEX_PATTERN_EVENTS_SECURITY =
  'index-pattern:events-security';
export const WAZUH_EVENTS_OTHER_PATTERN = 'wazuh-events-v5-other*';
export const HEALTH_CHECK_TASK_INDEX_PATTERN_EVENTS_OTHER =
  'index-pattern:events-other';
export const WAZUH_EVENTS_NETWORK_ACTIVITY_PATTERN =
  'wazuh-events-v5-network-activity*';
export const HEALTH_CHECK_TASK_INDEX_PATTERN_EVENTS_NETWORK_ACTIVITY =
  'index-pattern:events-network-activity';
export const WAZUH_EVENTS_CLOUD_SERVICES_PATTERN =
  'wazuh-events-v5-cloud-services*';
export const HEALTH_CHECK_TASK_INDEX_PATTERN_EVENTS_CLOUD_SERVICES =
  'index-pattern:events-cloud-services';
export const WAZUH_EVENTS_APLICATIONS_PATTERN = 'wazuh-events-v5-applications*';
export const HEALTH_CHECK_TASK_INDEX_PATTERN_EVENTS_APLICATIONS =
  'index-pattern:events-applications';
export const WAZUH_EVENTS_ACCESS_MANAGEMENT_PATTERN =
  'wazuh-events-v5-access-management*';
export const HEALTH_CHECK_TASK_INDEX_PATTERN_EVENTS_ACCESS_MANAGEMENT =
  'index-pattern:events-access-management';
export const HEALTH_CHECK_TASK_INDEX_PATTERN_EVENTS = 'index-pattern:events';
export const HEALTH_CHECK_TASK_INDEX_PATTERN_ACTIVE_RESPONSES =
  'index-pattern:active-responses';
export const WAZUH_EVENTS_UNCLASSIFIED_PATTERN =
  'wazuh-events-v5-unclassified*';
export const HEALTH_CHECK_TASK_INDEX_PATTERN_EVENTS_UNCLASSIFIED =
  'index-pattern:events-unclassified';
export const WAZUH_EVENTS_RAW_PATTERN = 'wazuh-events-raw-v5*';
export const HEALTH_CHECK_TASK_INDEX_PATTERN_EVENTS_RAW =
  'index-pattern:events-raw';

// Index patterns - Findings sub-patterns
export const WAZUH_FINDINGS_SYSTEM_ACTIVITY_PATTERN =
  'wazuh-findings-v5-system-activity*';
export const HEALTH_CHECK_TASK_INDEX_PATTERN_FINDINGS_SYSTEM_ACTIVITY =
  'index-pattern:findings-system-activity';
export const WAZUH_FINDINGS_SECURITY_PATTERN = 'wazuh-findings-v5-security*';
export const HEALTH_CHECK_TASK_INDEX_PATTERN_FINDINGS_SECURITY =
  'index-pattern:findings-security';
export const WAZUH_FINDINGS_OTHER_PATTERN = 'wazuh-findings-v5-other*';
export const HEALTH_CHECK_TASK_INDEX_PATTERN_FINDINGS_OTHER =
  'index-pattern:findings-other';
export const WAZUH_FINDINGS_NETWORK_ACTIVITY_PATTERN =
  'wazuh-findings-v5-network-activity*';
export const HEALTH_CHECK_TASK_INDEX_PATTERN_FINDINGS_NETWORK_ACTIVITY =
  'index-pattern:findings-network-activity';
export const WAZUH_FINDINGS_CLOUD_SERVICES_PATTERN =
  'wazuh-findings-v5-cloud-services*';
export const HEALTH_CHECK_TASK_INDEX_PATTERN_FINDINGS_CLOUD_SERVICES =
  'index-pattern:findings-cloud-services';
export const WAZUH_FINDINGS_APPLICATIONS_PATTERN =
  'wazuh-findings-v5-applications*';
export const HEALTH_CHECK_TASK_INDEX_PATTERN_FINDINGS_APPLICATIONS =
  'index-pattern:findings-applications';
export const WAZUH_FINDINGS_ACCESS_MANAGEMENT_PATTERN =
  'wazuh-findings-v5-access-management*';
export const HEALTH_CHECK_TASK_INDEX_PATTERN_FINDINGS_ACCESS_MANAGEMENT =
  'index-pattern:findings-access-management';
export const WAZUH_FINDINGS_UNCLASSIFIED_PATTERN =
  'wazuh-findings-v5-unclassified*';
export const HEALTH_CHECK_TASK_INDEX_PATTERN_FINDINGS_UNCLASSIFIED =
  'index-pattern:findings-unclassified';

// Index patterns - Threat Intel enrichments
export const WAZUH_INDEX_TYPE_THREATINTEL_ENRICHMENTS =
  'threatintel-enrichments';
export const WAZUH_THREATINTEL_ENRICHMENTS_PATTERN =
  'wazuh-threatintel-enrichments*';
export const HEALTH_CHECK_TASK_INDEX_PATTERN_THREATINTEL_ENRICHMENTS =
  'index-pattern:threatintel-enrichments';

// Index patterns - Security audit logs, written by the indexer's security plugin
export const SECURITY_AUDITLOGS_PATTERN = 'security-auditlogs*';
export const HEALTH_CHECK_TASK_INDEX_PATTERN_SECURITY_AUDITLOGS =
  'index-pattern:security-auditlogs';

// Time field
export const FIELD_TIMESTAMP = '@timestamp';

// Job - Wazuh initialize
export const WAZUH_PLUGIN_PLATFORM_TEMPLATE_NAME = 'wazuh-kibana';

export const WAZUH_SAMPLE_ALERTS_INDEX_SHARDS = 1;
export const WAZUH_SAMPLE_ALERTS_INDEX_REPLICAS = 0;
export const WAZUH_SAMPLE_ALERTS_CATEGORY_SECURITY = 'security';
export const WAZUH_SAMPLE_ALERTS_CATEGORY_AUDITING_POLICY_MONITORING =
  'auditing-policy-monitoring';
export const WAZUH_SAMPLE_ALERTS_CATEGORY_THREAT_DETECTION = 'threat-detection';
export const WAZUH_SAMPLE_FILE_INTEGRITY_MONITORING =
  'file-integrity-monitoring';
export const WAZUH_SAMPLE_SECURITY_CONFIGURATION_ASSESSMENT =
  'security-configuration-assessment';
export const WAZUH_SAMPLE_INVENTORY_AGENT = 'wazuh-inventory-agent';
export const WAZUH_SAMPLE_VULNERABILITIES = 'wazuh-vulnerabilities';
export const WAZUH_SAMPLE_METRICS_AGENTS = 'metrics-agents';
export const WAZUH_SAMPLE_METRICS_COMMS = 'metrics-comms';
export const WAZUH_SAMPLE_METRICS_NORMALIZATION = 'metrics-normalization';
export const WAZUH_SAMPLE_AGENT_STATS = 'agent-stats';
export const WAZUH_SAMPLE_ACTIVE_RESPONSES = 'active-responses';
export const WAZUH_SAMPLE_ALERTS_DEFAULT_NUMBER_DOCUMENTS = 1500;
export const WAZUH_SETTING_ALERTS_SAMPLE_PREFIX = {
  indexPatternPrefix: WAZUH_EVENTS_PATTERN.replace('*', ''),
  dataSet: 'wazuh-events',
};

export const WAZUH_SETTING_SCA_SAMPLE_PREFIX = {
  indexPatternPrefix: WAZUH_SCA_PATTERN.replace('*', ''),
  dataSet: 'states-sca',
};
export const WAZUH_SETTING_FIM_FILES_SAMPLE_PREFIX = {
  indexPatternPrefix: WAZUH_FIM_FILES_PATTERN.replace('*', ''),
  dataSet: 'states-fim-files',
};
export const WAZUH_SETTING_FIM_REGISTRY_KEYS_SAMPLE_PREFIX = {
  indexPatternPrefix: WAZUH_FIM_REGISTRY_KEYS_PATTERN.replace('*', ''),
  dataSet: 'states-fim-registry-keys',
};
export const WAZUH_SETTING_FIM_REGISTRY_VALUES_SAMPLE_PREFIX = {
  indexPatternPrefix: WAZUH_FIM_REGISTRY_VALUES_PATTERN.replace('*', ''),
  dataSet: 'states-fim-registry-values',
};
export const WAZUH_SETTING_INVENTORY_HARDWARE_SAMPLE_PREFIX = {
  indexPatternPrefix: WAZUH_IT_HYGIENE_HARDWARE_PATTERN.replace('*', ''),
  dataSet: 'states-inventory-hardware',
};
export const WAZUH_SETTING_INVENTORY_HOTFIXES_SAMPLE_PREFIX = {
  indexPatternPrefix: WAZUH_IT_HYGIENE_HOTFIXES_PATTERN.replace('*', ''),
  dataSet: 'states-inventory-hotfixes',
};
export const WAZUH_SETTING_INVENTORY_INTERFACES_SAMPLE_PREFIX = {
  indexPatternPrefix: WAZUH_IT_HYGIENE_INTERFACES_PATTERN.replace('*', ''),
  dataSet: 'states-inventory-interfaces',
};
export const WAZUH_SETTING_INVENTORY_PACKAGES_SAMPLE_PREFIX = {
  indexPatternPrefix: WAZUH_IT_HYGIENE_PACKAGES_PATTERN.replace('*', ''),
  dataSet: 'states-inventory-packages',
};
export const WAZUH_SETTING_INVENTORY_PORTS_SAMPLE_PREFIX = {
  indexPatternPrefix: WAZUH_IT_HYGIENE_PORTS_PATTERN.replace('*', ''),
  dataSet: 'states-inventory-ports',
};
export const WAZUH_SETTING_INVENTORY_NETWORKS_SAMPLE_PREFIX = {
  indexPatternPrefix: WAZUH_IT_HYGIENE_NETWORKS_PATTERN.replace('*', ''),
  dataSet: 'states-inventory-networks',
};
export const WAZUH_SETTING_INVENTORY_PROCESSES_SAMPLE_PREFIX = {
  indexPatternPrefix: WAZUH_IT_HYGIENE_PROCESSES_PATTERN.replace('*', ''),
  dataSet: 'states-inventory-processes',
};
export const WAZUH_SETTING_INVENTORY_PROTOCOLS_SAMPLE_PREFIX = {
  indexPatternPrefix: WAZUH_IT_HYGIENE_PROTOCOLS_PATTERN.replace('*', ''),
  dataSet: 'states-inventory-protocols',
};
export const WAZUH_SETTING_INVENTORY_SYSTEM_SAMPLE_PREFIX = {
  indexPatternPrefix: WAZUH_IT_HYGIENE_SYSTEM_PATTERN.replace('*', ''),
  dataSet: 'states-inventory-system',
};
export const WAZUH_SETTING_INVENTORY_GROUPS_SAMPLE_PREFIX = {
  indexPatternPrefix: WAZUH_IT_HYGIENE_GROUPS_PATTERN.replace('*', ''),
  dataSet: 'states-inventory-groups',
};
export const WAZUH_SETTING_INVENTORY_USERS_SAMPLE_PREFIX = {
  indexPatternPrefix: WAZUH_IT_HYGIENE_USERS_PATTERN.replace('*', ''),
  dataSet: 'states-inventory-users',
};
export const WAZUH_SETTING_VULNERABILITIES_SAMPLE_PREFIX = {
  indexPatternPrefix: WAZUH_VULNERABILITIES_PATTERN.replace('*', ''),
  dataSet: 'states-vulnerabilities',
};
export const WAZUH_SETTING_INVENTORY_SERVICES_SAMPLE_PREFIX = {
  indexPatternPrefix: WAZUH_IT_HYGIENE_SERVICES_PATTERN.replace('*', ''),
  dataSet: 'states-inventory-services',
};
export const WAZUH_SETTING_INVENTORY_BROWSER_EXTENSIONS_SAMPLE_PREFIX = {
  indexPatternPrefix: WAZUH_IT_HYGIENE_BROWSER_EXTENSIONS_PATTERN.replace(
    '*',
    '',
  ),
  dataSet: 'states-inventory-browser-extensions',
};
export const WAZUH_SETTING_METRICS_AGENTS_SAMPLE_PREFIX = {
  indexPatternPrefix: WAZUH_METRICS_AGENTS_PATTERN.replace('*', ''),
  dataSet: 'metrics-agents',
};
export const WAZUH_SETTING_METRICS_COMMS_SAMPLE_PREFIX = {
  indexPatternPrefix: WAZUH_METRICS_COMMS_PATTERN.replace('*', ''),
  dataSet: 'metrics-comms',
};
export const WAZUH_SETTING_METRICS_NORMALIZATION_SAMPLE_PREFIX = {
  indexPatternPrefix: WAZUH_METRICS_NORMALIZATION_PATTERN.replace('*', ''),
  dataSet: 'metrics-normalization',
};
export const WAZUH_SETTING_AGENT_STATS_SAMPLE_PREFIX = {
  indexPatternPrefix: WAZUH_AGENT_STATS_PATTERN.replace('*', ''),
  dataSet: 'agent-stats',
};

export const WAZUH_SETTING_ACTIVE_RESPONSES_SAMPLE_PREFIX = {
  indexPatternPrefix: WAZUH_ACTIVE_RESPONSES_PATTERN.replace('*', ''),
  dataSet: 'active-responses',
};

export const WAZUH_SAMPLE_DATA_CATEGORIES_TYPE_DATA = {
  [WAZUH_SAMPLE_METRICS_AGENTS]: [
    {
      indexPatternPrefix:
        WAZUH_SETTING_METRICS_AGENTS_SAMPLE_PREFIX.indexPatternPrefix,
      dataSet: WAZUH_SETTING_METRICS_AGENTS_SAMPLE_PREFIX.dataSet,
    },
  ],
  [WAZUH_SAMPLE_ALERTS_CATEGORY_SECURITY]: [
    {
      syscheck: true,
    },
    {
      aws: true,
    },
    {
      azure: true,
      count: 1000,
    },
    {
      office: true,
    },
    {
      gcp: true,
    },
    {
      authentication: true,
    },
    {
      ssh: true,
    },
    {
      apache: true,
      count: 2000,
    },
    {
      web: true,
    },
    {
      windows: { service_control_manager: true },
      count: 1000,
    },
    {
      github: true,
    },
  ].map(item => ({
    ...item,
    indexPatternPrefix: `${WAZUH_SETTING_ALERTS_SAMPLE_PREFIX.indexPatternPrefix}-${WAZUH_SAMPLE_ALERTS_CATEGORY_SECURITY}`,
    dataSet: WAZUH_SETTING_ALERTS_SAMPLE_PREFIX.dataSet,
  })),
  [WAZUH_SAMPLE_ALERTS_CATEGORY_AUDITING_POLICY_MONITORING]: [
    {
      'wazuh-rootcheck': true,
    },
    {
      audit: true,
    },
    {
      virustotal: true,
    },
    {
      yara: true,
    },
  ].map(item => ({
    ...item,
    indexPatternPrefix: `${WAZUH_SETTING_ALERTS_SAMPLE_PREFIX.indexPatternPrefix}-${WAZUH_SAMPLE_ALERTS_CATEGORY_AUDITING_POLICY_MONITORING}`,
    dataSet: WAZUH_SETTING_ALERTS_SAMPLE_PREFIX.dataSet,
  })),
  [WAZUH_SAMPLE_ALERTS_CATEGORY_THREAT_DETECTION]: [
    {
      vulnerabilities: true,
    },
    {},
    {
      docker: true,
    },
    {
      mitre: true,
    },
  ].map(item => ({
    ...item,
    indexPatternPrefix: `${WAZUH_SETTING_ALERTS_SAMPLE_PREFIX.indexPatternPrefix}-${WAZUH_SAMPLE_ALERTS_CATEGORY_THREAT_DETECTION}`,
    dataSet: WAZUH_SETTING_ALERTS_SAMPLE_PREFIX.dataSet,
  })),
  [WAZUH_SAMPLE_FILE_INTEGRITY_MONITORING]: [
    {
      files: true,
      indexPatternPrefix:
        WAZUH_SETTING_FIM_FILES_SAMPLE_PREFIX.indexPatternPrefix,
      dataSet: WAZUH_SETTING_FIM_FILES_SAMPLE_PREFIX.dataSet,
    },
    {
      indexPatternPrefix:
        WAZUH_SETTING_FIM_REGISTRY_KEYS_SAMPLE_PREFIX.indexPatternPrefix,
      dataSet: WAZUH_SETTING_FIM_REGISTRY_KEYS_SAMPLE_PREFIX.dataSet,
    },
    {
      indexPatternPrefix:
        WAZUH_SETTING_FIM_REGISTRY_VALUES_SAMPLE_PREFIX.indexPatternPrefix,
      dataSet: WAZUH_SETTING_FIM_REGISTRY_VALUES_SAMPLE_PREFIX.dataSet,
    },
  ],
  [WAZUH_SAMPLE_SECURITY_CONFIGURATION_ASSESSMENT]: [
    {
      sca: true,
      indexPatternPrefix: WAZUH_SETTING_SCA_SAMPLE_PREFIX.indexPatternPrefix,
      dataSet: WAZUH_SETTING_SCA_SAMPLE_PREFIX.dataSet,
    },
  ],
  [WAZUH_SAMPLE_INVENTORY_AGENT]: [
    {
      registries: true,
      indexPatternPrefix:
        WAZUH_SETTING_INVENTORY_HARDWARE_SAMPLE_PREFIX.indexPatternPrefix,
      dataSet: WAZUH_SETTING_INVENTORY_HARDWARE_SAMPLE_PREFIX.dataSet,
    },
    {
      registries: true,
      indexPatternPrefix:
        WAZUH_SETTING_INVENTORY_HOTFIXES_SAMPLE_PREFIX.indexPatternPrefix,
      dataSet: WAZUH_SETTING_INVENTORY_HOTFIXES_SAMPLE_PREFIX.dataSet,
    },
    {
      registries: true,
      indexPatternPrefix:
        WAZUH_SETTING_INVENTORY_INTERFACES_SAMPLE_PREFIX.indexPatternPrefix,
      dataSet: WAZUH_SETTING_INVENTORY_INTERFACES_SAMPLE_PREFIX.dataSet,
    },
    {
      registries: true,
      indexPatternPrefix:
        WAZUH_SETTING_INVENTORY_NETWORKS_SAMPLE_PREFIX.indexPatternPrefix,
      dataSet: WAZUH_SETTING_INVENTORY_NETWORKS_SAMPLE_PREFIX.dataSet,
    },
    {
      registries: true,
      indexPatternPrefix:
        WAZUH_SETTING_INVENTORY_PACKAGES_SAMPLE_PREFIX.indexPatternPrefix,
      dataSet: WAZUH_SETTING_INVENTORY_PACKAGES_SAMPLE_PREFIX.dataSet,
    },
    {
      registries: true,
      indexPatternPrefix:
        WAZUH_SETTING_INVENTORY_PORTS_SAMPLE_PREFIX.indexPatternPrefix,
      dataSet: WAZUH_SETTING_INVENTORY_PORTS_SAMPLE_PREFIX.dataSet,
    },
    {
      registries: true,
      indexPatternPrefix:
        WAZUH_SETTING_INVENTORY_PROCESSES_SAMPLE_PREFIX.indexPatternPrefix,
      dataSet: WAZUH_SETTING_INVENTORY_PROCESSES_SAMPLE_PREFIX.dataSet,
    },
    {
      registries: true,
      indexPatternPrefix:
        WAZUH_SETTING_INVENTORY_PROTOCOLS_SAMPLE_PREFIX.indexPatternPrefix,
      dataSet: WAZUH_SETTING_INVENTORY_PROTOCOLS_SAMPLE_PREFIX.dataSet,
    },
    {
      registries: true,
      indexPatternPrefix:
        WAZUH_SETTING_INVENTORY_SYSTEM_SAMPLE_PREFIX.indexPatternPrefix,
      dataSet: WAZUH_SETTING_INVENTORY_SYSTEM_SAMPLE_PREFIX.dataSet,
    },
    {
      registries: true,
      indexPatternPrefix:
        WAZUH_SETTING_INVENTORY_USERS_SAMPLE_PREFIX.indexPatternPrefix,
      dataSet: WAZUH_SETTING_INVENTORY_USERS_SAMPLE_PREFIX.dataSet,
    },
    {
      registries: true,
      indexPatternPrefix:
        WAZUH_SETTING_INVENTORY_GROUPS_SAMPLE_PREFIX.indexPatternPrefix,
      dataSet: WAZUH_SETTING_INVENTORY_GROUPS_SAMPLE_PREFIX.dataSet,
    },
    {
      registries: true,
      indexPatternPrefix:
        WAZUH_SETTING_INVENTORY_SERVICES_SAMPLE_PREFIX.indexPatternPrefix,
      dataSet: WAZUH_SETTING_INVENTORY_SERVICES_SAMPLE_PREFIX.dataSet,
    },
    {
      registries: true,
      indexPatternPrefix:
        WAZUH_SETTING_INVENTORY_BROWSER_EXTENSIONS_SAMPLE_PREFIX.indexPatternPrefix,
      dataSet: WAZUH_SETTING_INVENTORY_BROWSER_EXTENSIONS_SAMPLE_PREFIX.dataSet,
    },
  ],
  [WAZUH_SAMPLE_METRICS_COMMS]: [
    {
      indexPatternPrefix:
        WAZUH_SETTING_METRICS_COMMS_SAMPLE_PREFIX.indexPatternPrefix,
      dataSet: WAZUH_SETTING_METRICS_COMMS_SAMPLE_PREFIX.dataSet,
    },
  ],
  [WAZUH_SAMPLE_METRICS_NORMALIZATION]: [
    {
      indexPatternPrefix:
        WAZUH_SETTING_METRICS_NORMALIZATION_SAMPLE_PREFIX.indexPatternPrefix,
      dataSet: WAZUH_SETTING_METRICS_NORMALIZATION_SAMPLE_PREFIX.dataSet,
    },
  ],
  [WAZUH_SAMPLE_AGENT_STATS]: [
    {
      // The index keeps the latest report of each agent, so a document per
      // agent is enough to cover the agents of a development environment
      count: 100,
      indexPatternPrefix:
        WAZUH_SETTING_AGENT_STATS_SAMPLE_PREFIX.indexPatternPrefix,
      dataSet: WAZUH_SETTING_AGENT_STATS_SAMPLE_PREFIX.dataSet,
    },
  ],
  [WAZUH_SAMPLE_ACTIVE_RESPONSES]: [
    {
      count: 200,
      indexPatternPrefix:
        WAZUH_SETTING_ACTIVE_RESPONSES_SAMPLE_PREFIX.indexPatternPrefix,
      dataSet: WAZUH_SETTING_ACTIVE_RESPONSES_SAMPLE_PREFIX.dataSet,
    },
  ],
  [WAZUH_SAMPLE_VULNERABILITIES]: [
    {
      vulnerabilities: true,
      indexPatternPrefix:
        WAZUH_SETTING_VULNERABILITIES_SAMPLE_PREFIX.indexPatternPrefix,
      dataSet: WAZUH_SETTING_VULNERABILITIES_SAMPLE_PREFIX.dataSet,
    },
  ],
};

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
// Longest delay a queued job can be scheduled with
export const WAZUH_QUEUE_MAX_DELAY_MS = 60000;
// Pending jobs the queue holds, so delayed requests cannot exhaust the memory
export const WAZUH_QUEUE_MAX_JOBS = 50;
// Pending jobs one user can hold, so a single user cannot fill the queue
export const WAZUH_QUEUE_MAX_JOBS_PER_USER = 5;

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
  GOOGLE_CLOUD_PLATFORM = 'gcp',
  POLICY_MONITORING = 'pm',
  SECURITY_CONFIGURATION_ASSESSMENT = 'sca',
  AUDITING = 'azure-audit',
  VULNERABILITIES = 'vuls',
  DOCKER = 'docker',
  MITRE_ATTACK = 'mitre',
  CMMC = 'cmmc',
  FEDRAMP = 'fedramp',
  HIPAA = 'hipaa',
  ISO_27001 = 'iso-27001',
  NIS2 = 'nis2',
  NIST_800_53 = 'nist-800-53',
  NIST_800_171 = 'nist-800-171',
  PCI_DSS = 'pci-dss',
  TSC = 'tsc',
  VIRUSTOTAL = 'virustotal',
  GDPR = 'gdpr',
  GITHUB = 'github',
  ACTIVE_RESPONSE = 'active-response-dashboard',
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
}

export const DATA_SOURCE_FILTER_CONTROLLED_EXCLUDE_SERVER =
  'hidden-exclude-server';
export const DATA_SOURCE_FILTER_CONTROLLED_PINNED_AGENT = 'pinned-agent';
export const DATA_SOURCE_FILTER_CONTROLLED_CLUSTER_MANAGER = 'cluster-manager';
export const DATA_SOURCE_FILTER_CONTROLLED_REGULATORY_COMPLIANCE_REQUIREMENT =
  'hidden-regulatory-compliance-requirement';
export const DATA_SOURCE_FILTER_CONTROLLED_REGULATORY_COMPLIANCE_OTHER_REQUIREMENT =
  'hidden-regulatory-compliance-other-requirement';
export const DATA_SOURCE_FILTER_CONTROLLED_REGULATORY_COMPLIANCE_OTHER_REQUIREMENT_VALUE =
  'regulatory-compliance-other-requirement-value';
export const DATA_SOURCE_FILTER_CONTROLLED_PCI_DSS_EXIST = 'pci-dss-exist';
export const DATA_SOURCE_FILTER_CONTROLLED_FEDRAMP_EXIST = 'fedramp-exist';
export const DATA_SOURCE_FILTER_CONTROLLED_VULNERABILITIES_RULE_GROUP =
  'vulnerabilities-rule-group';
export const DATA_SOURCE_FILTER_CONTROLLED_OFFICE_365_RULE_GROUP =
  'office-365-rule-group';
export const DATA_SOURCE_FILTER_CONTROLLED_GITHUB_RULE_GROUP =
  'github-rule-group';
export const DATA_SOURCE_FILTER_CONTROLLED_TSC_EXIST = 'tsc-rule-exist';
export const DATA_SOURCE_FILTER_CONTROLLED_CMMC_EXIST = 'cmmc-rule-exist';
export const DATA_SOURCE_FILTER_CONTROLLED_NIST_800_53_EXIST =
  'nist-800-53-rule-exist';
export const DATA_SOURCE_FILTER_CONTROLLED_NIST_800_171_EXIST =
  'nist-800-171-rule-exist';
export const DATA_SOURCE_FILTER_CONTROLLED_GDPR_EXIST = 'gdpr-rule-exist';
export const DATA_SOURCE_FILTER_CONTROLLED_HIPAA_EXIST = 'hipaa-rule-exist';
export const DATA_SOURCE_FILTER_CONTROLLED_NIS2_EXIST = 'nis2-rule-exist';
export const DATA_SOURCE_FILTER_CONTROLLED_DOCKER_RULE_GROUP =
  'docker-rule-group';
export const DATA_SOURCE_FILTER_CONTROLLED_MITRE_ATTACK_RULE =
  'mitre-attack-rule';
export const DATA_SOURCE_FILTER_CONTROLLED_MITRE_ATTACK_RULE_ID =
  'hidden-mitre-attack-rule-id';
export const DATA_SOURCE_FILTER_CONTROLLED_GOOGLE_CLOUD_RULE_GROUP =
  'gcp-rule-group';
export const DATA_SOURCE_FILTER_CONTROLLED_MALWARE_DETECTION_THREAT_ENRICHMENTS_EXIST =
  'malware-detection-threat-enrichments-exist';
export const DATA_SOURCE_FILTER_CONTROLLED_AWS_RULE_GROUP = 'aws-rule-group';
export const DATA_SOURCE_FILTER_CONTROLLED_AZURE_RULE_GROUP =
  'azure-rule-group'; // TODO: change this to 'azure-rule-group' if needed when Azure data source is implemented
export const DATA_SOURCE_FILTER_CONTROLLED_CASES_EXIST = 'cases-status-exist';
export const DATA_SOURCE_FILTER_CONTROLLED_FIM_RULE_GROUP = 'fim-rule-group';
export const DATA_SOURCE_FILTER_CONTROLLED_IT_HYGIENE_RULE_GROUP =
  'it-hygiene-rule-group';
export const DATA_SOURCE_FILTER_CONTROLLED_CONFIGURATION_ASSASSMENT_RULE_GROUP =
  'configuration-assessment-rule-group';
export const DATA_SOURCE_FILTER_CONTROLLED_ISO27001_EXIST =
  'iso27001-rule-exist';

// Wazuh links
export const WAZUH_LINK_GITHUB = 'https://github.com/wazuh';
export const WAZUH_LINK_GOOGLE_GROUPS =
  'https://groups.google.com/forum/#!forum/wazuh';
export const WAZUH_LINK_SLACK = 'https://wazuh.com/community/join-us-on-slack';

export const HEALTH_CHECK = 'health-check';

// Health check
export const HEALTH_CHECK_REDIRECTION_TIME = 300; // ms

// Plugin platform settings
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

// Plugin platform
export const PLUGIN_PLATFORM_NAME = 'dashboard';
export const PLUGIN_PLATFORM_INSTALLATION_USER = 'wazuh-dashboard';
export const PLUGIN_PLATFORM_INSTALLATION_USER_GROUP = 'wazuh-dashboard';
export const PLUGIN_PLATFORM_WAZUH_DOCUMENTATION_URL_PATH_UPGRADE_PLATFORM =
  'upgrade-guide';
export const PLUGIN_PLATFORM_WAZUH_DOCUMENTATION_URL_PATH_TROUBLESHOOTING =
  'user-manual/wazuh-dashboard/troubleshooting.html';
export const PLUGIN_PLATFORM_WAZUH_DOCUMENTATION_URL_PATH_APP_CONFIGURATION =
  'user-manual/wazuh-dashboard/wazuh-dashboard-configurations.html';

export const PLUGIN_PLATFORM_REQUEST_HEADERS = {
  'osd-xsrf': 'kibana',
};

// Plugin app
export const PLUGIN_APP_NAME = 'dashboard';

// UI
export const UI_COLOR_STATUS = {
  success: '#007871',
  danger: '#BD271E',
  warning: '#FEC514',
  disabled: '#646A77',
  info: '#6092C0',
  default: '#000000',
  failed: '#CC5642',
  notApplicable: '#B9A888',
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
    'wazuh.common.agentStatus.active',
    {
      defaultMessage: 'Active',
    },
  ),
  [API_NAME_AGENT_STATUS.DISCONNECTED]: i18n.translate(
    'wazuh.common.agentStatus.disconnected',
    {
      defaultMessage: 'Disconnected',
    },
  ),
  [API_NAME_AGENT_STATUS.PENDING]: i18n.translate(
    'wazuh.common.agentStatus.pending',
    {
      defaultMessage: 'Pending',
    },
  ),
  [API_NAME_AGENT_STATUS.NEVER_CONNECTED]: i18n.translate(
    'wazuh.common.agentStatus.neverConnected',
    { defaultMessage: 'Never connected' },
  ),
  default: i18n.translate('wazuh.common.agentStatus.unknown', {
    defaultMessage: 'Unknown',
  }),
} as const;

export const UI_DESCRIPTION_AGENT_STATUS = {
  [API_NAME_AGENT_STATUS.ACTIVE]: i18n.translate(
    'wazuh.common.agentStatusDescription.active',
    {
      defaultMessage:
        'The agent is connected and sends keep-alive messages to the manager.',
    },
  ),
  [API_NAME_AGENT_STATUS.DISCONNECTED]: i18n.translate(
    'wazuh.common.agentStatusDescription.disconnected',
    {
      defaultMessage:
        'The agent stopped, sent no keep-alive for agents_disconnection_time (15 minutes by default), or the manager restarted and is waiting for its next keep-alive.',
    },
  ),
  [API_NAME_AGENT_STATUS.PENDING]: i18n.translate(
    'wazuh.common.agentStatusDescription.pending',
    {
      defaultMessage:
        'The agent started and contacted the manager, which is waiting for its first keep-alive.',
    },
  ),
  [API_NAME_AGENT_STATUS.NEVER_CONNECTED]: i18n.translate(
    'wazuh.common.agentStatusDescription.neverConnected',
    {
      defaultMessage:
        'The agent is enrolled but has never connected to the manager.',
    },
  ),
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
      'wazuh.common.agentStatusCode.connectedLabel',
      {
        defaultMessage: 'Connected',
      },
    ),
    STATUS_DESCRIPTION: i18n.translate(
      'wazuh.common.agentStatusCode.connected',
      {
        defaultMessage: 'Agent is connected',
      },
    ),
  },
  {
    STATUS_CODE: 1,
    STATUS_LABEL: i18n.translate(
      'wazuh.common.agentStatusCode.invalidVersionLabel',
      {
        defaultMessage: 'Invalid version',
      },
    ),
    STATUS_DESCRIPTION: i18n.translate(
      'wazuh.common.agentStatusCode.invalidVersion',
      {
        defaultMessage: 'Invalid agent version',
      },
    ),
  },
  {
    STATUS_CODE: 2,
    STATUS_LABEL: i18n.translate(
      'wazuh.common.agentStatusCode.versionErrorLabel',
      {
        defaultMessage: 'Version error',
      },
    ),
    STATUS_DESCRIPTION: i18n.translate(
      'wazuh.common.agentStatusCode.versionError',
      {
        defaultMessage: 'Error retrieving version',
      },
    ),
  },
  {
    STATUS_CODE: 3,
    STATUS_LABEL: i18n.translate(
      'wazuh.common.agentStatusCode.shutdownReceivedLabel',
      {
        defaultMessage: 'Stopped',
      },
    ),
    STATUS_DESCRIPTION: i18n.translate(
      'wazuh.common.agentStatusCode.shutdownReceived',
      {
        defaultMessage: 'Shutdown message received',
      },
    ),
  },
  {
    STATUS_CODE: 4,
    STATUS_LABEL: i18n.translate(
      'wazuh.common.agentStatusCode.noKeepAliveLabel',
      {
        defaultMessage: 'No keepalive',
      },
    ),
    STATUS_DESCRIPTION: i18n.translate(
      'wazuh.common.agentStatusCode.noKeepAlive',
      {
        defaultMessage: 'Disconnected because no keepalive received',
      },
    ),
  },
  {
    STATUS_CODE: 5,
    STATUS_LABEL: i18n.translate(
      'wazuh.common.agentStatusCode.connectionResetLabel',
      {
        defaultMessage: 'Manager reset',
      },
    ),
    STATUS_DESCRIPTION: i18n.translate(
      'wazuh.common.agentStatusCode.connectionReset',
      {
        defaultMessage: 'Connection reset by manager',
      },
    ),
  },
  {
    STATUS_CODE: 6,
    STATUS_LABEL: i18n.translate(
      'wazuh.common.agentStatusCode.connectionClosedLabel',
      {
        defaultMessage: 'Connection closed',
      },
    ),
    STATUS_DESCRIPTION: i18n.translate(
      'wazuh.common.agentStatusCode.connectionClosed',
      {
        defaultMessage: 'Connection closed without a shutdown message',
      },
    ),
  },
];

// How often to re-check GET /agents while an upgrade is pending.
export const AGENT_UPGRADE_STATUS_POLL_INTERVAL_MS = 15000;
// Stop tracking an agent's upgrade if its version hasn't changed by then.
export const AGENT_UPGRADE_STATUS_POLL_TIMEOUT_MS = 15 * 60 * 1000;

// Documentation
export const DOCUMENTATION_WEB_BASE_URL = 'https://documentation.wazuh.com';

// Default Elasticsearch user name context
export const ELASTIC_NAME = 'elastic';

// Default Wazuh indexer name
export const WAZUH_INDEXER_NAME = 'indexer';

// Not timeFieldName on index pattern
export const NOT_TIME_FIELD_NAME_INDEX_PATTERN =
  'not_time_field_name_index_pattern';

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
}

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

// ID used to refer the createOsdUrlStateStorage state
export const OSD_URL_STATE_STORAGE_ID = 'state:storeInSessionStorage';

export const APP_STATE_URL_KEY = '_a';
export const GLOBAL_STATE_URL_KEY = '_g';

export enum FilterStateStore {
  APP_STATE = 'appState',
  GLOBAL_STATE = 'globalState',
}

export const SUPPORTED_LANGUAGES = {
  DQL: 'kuery',
  LUCENE: 'lucene',
} as const;

export const SUPPORTED_LANGUAGES_ARRAY = Object.values(SUPPORTED_LANGUAGES);

export const HEALTH_CHECK_TASK_INDEX_PATTERN_VULNERABILITIES_STATES =
  'index-pattern:states-vulnerabilities';

export const HEALTH_CHECK_TASK_INDEX_PATTERN_METRICS_AGENTS =
  'index-pattern:metrics-agents';
export const HEALTH_CHECK_TASK_INDEX_PATTERN_METRICS_COMMS =
  'index-pattern:metrics-comms';
export const HEALTH_CHECK_TASK_INDEX_PATTERN_METRICS_NORMALIZATION =
  'index-pattern:metrics-normalization';

export const HEALTH_CHECK_TASK_INDEX_PATTERN_IT_HYGIENE_STATES =
  'index-pattern:states-inventory';

export const HEALTH_CHECK_TASK_INDEX_PATTERN_AGENT_CONFIG =
  'index-pattern:agent-config';

export const HEALTH_CHECK_TASK_INDEX_PATTERN_IT_HYGIENE_GROUPS_STATES =
  'index-pattern:states-inventory-groups';

export const HEALTH_CHECK_TASK_INDEX_PATTERN_IT_HYGIENE_HARDWARE_STATES =
  'index-pattern:states-inventory-hardware';

export const HEALTH_CHECK_TASK_INDEX_PATTERN_IT_HYGIENE_HOTFIXES_STATES =
  'index-pattern:states-inventory-hotfixes';

export const HEALTH_CHECK_TASK_INDEX_PATTERN_IT_HYGIENE_INTERFACES_STATES =
  'index-pattern:states-inventory-interfaces';

export const HEALTH_CHECK_TASK_INDEX_PATTERN_IT_HYGIENE_NETWORKS_STATES =
  'index-pattern:states-inventory-networks';

export const HEALTH_CHECK_TASK_INDEX_PATTERN_IT_HYGIENE_PACKAGES_STATES =
  'index-pattern:states-inventory-packages';

export const HEALTH_CHECK_TASK_INDEX_PATTERN_IT_HYGIENE_PORTS_STATES =
  'index-pattern:states-inventory-ports';

export const HEALTH_CHECK_TASK_INDEX_PATTERN_IT_HYGIENE_PROCESSES_STATES =
  'index-pattern:states-inventory-processes';

export const HEALTH_CHECK_TASK_INDEX_PATTERN_IT_HYGIENE_PROTOCOLS_STATES =
  'index-pattern:states-inventory-protocols';

export const HEALTH_CHECK_TASK_INDEX_PATTERN_IT_HYGIENE_SYSTEM_STATES =
  'index-pattern:states-inventory-system';

export const HEALTH_CHECK_TASK_INDEX_PATTERN_IT_HYGIENE_USERS_STATES =
  'index-pattern:states-inventory-users';

export const HEALTH_CHECK_TASK_INDEX_PATTERN_IT_HYGIENE_SERVICES_STATES =
  'index-pattern:states-inventory-services';

export const HEALTH_CHECK_TASK_INDEX_PATTERN_IT_HYGIENE_BROWSER_EXTENSIONS_STATES =
  'index-pattern:states-inventory-browser-extensions';

export const HEALTH_CHECK_TASK_INDEX_PATTERN_FIM_STATES =
  'index-pattern:states-fim';

export const HEALTH_CHECK_TASK_INDEX_PATTERN_FIM_FILES_STATES =
  'index-pattern:states-fim-files';

export const HEALTH_CHECK_TASK_INDEX_PATTERN_FIM_REGISTRY_STATES =
  'index-pattern:states-fim-registry-keys';

export const HEALTH_CHECK_TASK_INDEX_PATTERN_FIM_REGISTRY_VALUES_STATES =
  'index-pattern:states-fim-registry-values';

export const HEALTH_CHECK_TASK_INDEX_PATTERN_SCA_STATES =
  'index-pattern:states-sca';

export const HEALTH_CHECK_TASK_INDEX_PATTERN_AGENT_STATS =
  'index-pattern:agent-stats';

export const HEALTH_CHECK_TASK_INDEX_PATTERNS = 'saved-objects:index-patterns';

export const HEALTH_CHECK_TASK_CERTIFICATE_VALIDITY =
  'server-api:certificate-validity';

export const HEALTH_CHECK_TASK_SERVER_API_CONNECTION =
  'server-api:connection-compatibility';

export const HEALTH_CHECK_TASK_SERVER_API_RUN_AS = 'server-api:run-as';

export const HEALTH_CHECK_TASK_DASHBOARDS = 'saved-objects:dashboards';

export const HEALTH_CHECK_TASK_SAVED_OBJECTS_MISSING_FIELDS =
  'saved-objects:missing-fields';

export const HEALTH_CHECK_TASK_NOTIFICATION_CHANNELS =
  'integrations:default-notifications-channels';

// Certificate validity health check
export const CERTIFICATE_EXPIRY_WARNING_SETTING =
  'healthCheckCertificateExpiryWarningDays';
export const CERTIFICATE_EXPIRY_CRITICAL_SETTING =
  'healthCheckCertificateExpiryCriticalDays';

export const INDEX_PATTERN_EVENTS_REQUIRED_FIELDS = [
  FIELD_TIMESTAMP,
  'wazuh.integration.decoders',
  'wazuh.cluster.node',
  'wazuh.agent.id',
];

/** Dashboards ids **/

export const THREAT_HUNTING_DASHBOARD_ID = 'threat-hunting-overview-dashboard';
export const THREAT_HUNTING_AGENT_DASHBOARD_ID =
  'threat-hunting-pinned-agent-dashboard';
export const CASE_MANAGEMENT_CASES_DASHBOARD_ID =
  'case-management-cases-dashboard-tab';
export const CASE_MANAGEMENT_DASHBOARD_ID = 'case-management-dashboard-tab';

export const AMAZON_WEB_SERVICES_DASHBOARD_ID = 'aws-overview-dashboard-tab';
export const AMAZON_WEB_SERVICES_AGENT_DASHBOARD_ID =
  'aws-pinned-agent-dashboard-tab';

export const AZURE_DASHBOARD_ID = 'azure-overview-dashboard-tab';
export const AZURE_AGENT_DASHBOARD_ID = 'azure-pinned-agent-dashboard-tab';

export const DOCKER_DASHBOARD_ID = 'docker-overview-dashboard-tab';
export const DOCKER_AGENT_DASHBOARD_ID = 'docker-pinned-agent-dashboard-tab';

export const ACTIVE_RESPONSES_DASHBOARD_ID =
  'active-response-overview-dashboard-tab';
export const ACTIVE_RESPONSES_AGENT_DASHBOARD_ID =
  'active-response-pinned-agent-dashboard-tab';

export const FIM_DASHBOARD_ID = 'fim-overview-dashboard';
export const FIM_AGENT_DASHBOARD_ID = 'fim-pinned-agent-dashboard';

// FIM inventory dashboard IDs
export const FIM_FILES_INVENTORY_ID = 'fim-files-dashboard';
export const FIM_REGISTRY_KEYS_INVENTORY_ID = 'fim-registry-keys-dashboard';
export const FIM_REGISTRY_VALUES_INVENTORY_ID = 'fim-registry-values-dashboard';
export const FIM_FILES_AGENT_INVENTORY_ID = 'fim-files-dashboard';
export const FIM_REGISTRY_KEYS_AGENT_INVENTORY_ID =
  'fim-registry-keys-dashboard';
export const FIM_REGISTRY_VALUES_AGENT_INVENTORY_ID =
  'fim-registry-values-dashboard';

export const MALWARE_DETECTION_DASHBOARD_ID =
  'malware-detection-overview-dashboard-tab';
export const MALWARE_DETECTION_AGENT_DASHBOARD_ID =
  'malware-detection-pinned-agent-dashboard-tab';

export const PCI_DSS_DASHBOARD_ID = 'pci-overview-dashboard-tab';
export const PCI_DSS_AGENT_DASHBOARD_ID = 'pci-pinned-agent-dashboard-tab';

export const GDPR_DASHBOARD_ID = 'gdpr-overview-dashboard';
export const GDPR_AGENT_DASHBOARD_ID = 'gdpr-pinned-agent-dashboard';

export const HIPAA_DASHBOARD_ID = 'hipaa-overview-dashboard-tab';
export const HIPAA_AGENT_DASHBOARD_ID = 'hipaa-pinned-agent-dashboard-tab';

export const NIST_800_53_DASHBOARD_ID = 'nist-800-53-overview-dashboard-tab';
export const NIST_800_53_AGENT_DASHBOARD_ID =
  'nist-800-53-pinned-agent-dashboard-tab';

export const NIST_800_171_DASHBOARD_ID = 'nist-800-171-overview-dashboard-tab';
export const NIST_800_171_AGENT_DASHBOARD_ID =
  'nist-800-171-pinned-agent-dashboard-tab';

export const TSC_DASHBOARD_ID = 'tsc-overview-dashboard-tab';
export const TSC_AGENT_DASHBOARD_ID = 'tsc-pinned-agent-dashboard-tab';

export const CMMC_DASHBOARD_ID = 'cmmc-overview-dashboard-tab';
export const CMMC_AGENT_DASHBOARD_ID = 'cmmc-pinned-agent-dashboard-tab';

export const ISO27001_DASHBOARD_ID = 'iso27001-overview-dashboard-tab';
export const ISO27001_AGENT_DASHBOARD_ID =
  'iso27001-pinned-agent-dashboard-tab';

export const FEDRAMP_DASHBOARD_ID = 'fedramp-overview-dashboard-tab';
export const FEDRAMP_AGENT_DASHBOARD_ID = 'fedramp-pinned-agent-dashboard-tab';

export const NIS2_DASHBOARD_ID = 'nis2-overview-dashboard-tab';
export const NIS2_AGENT_DASHBOARD_ID = 'nis2-pinned-agent-dashboard-tab';

export const GITHUB_DASHBOARD_ID = 'github-overview-dashboard-tab';
export const GITHUB_AGENT_DASHBOARD_ID = 'github-pinned-agent-dashboard-tab';

export const GOOGLE_CLOUD_DASHBOARD_ID = 'google-cloud-detector-dashboard-tab';
export const GOOGLE_CLOUD_AGENT_DASHBOARD_ID =
  'google-cloud-pinned-agent-dashboard';

export const MITRE_ATTACK_DASHBOARD_ID = 'mitre-overview-dashboard-tab';
export const MITRE_ATTACK_AGENT_DASHBOARD_ID =
  'mitre-pinned-agent-dashboard-tab';

export const OFFICE_365_DASHBOARD_ID = 'office-overview-dashboard-tab';

export const IT_HYGIENE_DASHBOARD_ID = 'it-hygiene-overview-dashboard-tab';
export const IT_HYGIENE_AGENT_DASHBOARD_ID =
  'it-hygiene-overview-dashboard-tab';

export const IT_HYGIENE_INTERFACES_INVENTORY_ID =
  'it-hygiene-networks-inventories-interfaces-dashboard-tab';
export const IT_HYGIENE_INTERFACES_AGENT_INVENTORY_ID =
  'it-hygiene-networks-inventories-interfaces-dashboard-tab';

// IT Hygiene inventory dashboard IDs per category
export const IT_HYGIENE_NETWORKS_INVENTORY_ID =
  'it-hygiene-networks-inventories-networks-dashboard-tab';
export const IT_HYGIENE_NETWORKS_AGENT_INVENTORY_ID =
  'it-hygiene-networks-inventories-networks-dashboard-tab';

export const IT_HYGIENE_PROTOCOLS_INVENTORY_ID =
  'it-hygiene-networks-inventories-protocols-dashboard-tab';
export const IT_HYGIENE_PROTOCOLS_AGENT_INVENTORY_ID =
  'it-hygiene-networks-inventories-protocols-dashboard-tab';

export const IT_HYGIENE_LISTENERS_INVENTORY_ID =
  'it-hygiene-networks-inventories-services-dashboard-tab';
export const IT_HYGIENE_LISTENERS_AGENT_INVENTORY_ID =
  'it-hygiene-networks-inventories-services-dashboard-tab';

export const IT_HYGIENE_SERVICES_INVENTORY_ID =
  'it-hygiene-services-dashboard-tab';
export const IT_HYGIENE_SERVICES_AGENT_INVENTORY_ID =
  'it-hygiene-services-dashboard-tab';

export const IT_HYGIENE_TRAFFIC_INVENTORY_ID =
  'it-hygiene-networks-inventories-traffic-dashboard-tab';
export const IT_HYGIENE_TRAFFIC_AGENT_INVENTORY_ID =
  'it-hygiene-networks-inventories-traffic-dashboard-tab';

export const IT_HYGIENE_SYSTEM_INVENTORY_ID =
  'it-hygiene-system-inventories-system-dashboard-tab';
export const IT_HYGIENE_SYSTEM_AGENT_INVENTORY_ID =
  'it-hygiene-system-inventories-system-dashboard-tab';

export const IT_HYGIENE_HARDWARE_INVENTORY_ID =
  'it-hygiene-system-inventories-hardware-dashboard-tab';
export const IT_HYGIENE_HARDWARE_AGENT_INVENTORY_ID =
  'it-hygiene-system-inventories-hardware-dashboard-tab';

export const IT_HYGIENE_PACKAGES_INVENTORY_ID =
  'it-hygiene-packages-inventories-packages-dashboard-tab';
export const IT_HYGIENE_PACKAGES_AGENT_INVENTORY_ID =
  'it-hygiene-packages-inventories-packages-dashboard-tab';

export const IT_HYGIENE_HOTFIXES_INVENTORY_ID =
  'it-hygiene-packages-inventories-hotfixes-dashboard-tab';
export const IT_HYGIENE_HOTFIXES_AGENT_INVENTORY_ID =
  'it-hygiene-packages-inventories-hotfixes-dashboard-tab';

export const IT_HYGIENE_BROWSER_EXTENSIONS_INVENTORY_ID =
  'it-hygiene-packages-inventories-browser-extensions-dashboard-tab';
export const IT_HYGIENE_BROWSER_EXTENSIONS_AGENT_INVENTORY_ID =
  'it-hygiene-packages-inventories-browser-extensions-dashboard-tab';

export const IT_HYGIENE_PROCESSES_INVENTORY_ID =
  'it-hygiene-processes-dashboard-tab';
export const IT_HYGIENE_PROCESSES_AGENT_INVENTORY_ID =
  'it-hygiene-processes-dashboard-tab';

export const IT_HYGIENE_USERS_INVENTORY_ID =
  'it-hygiene-user-inventories-users-dashboard-tab';
export const IT_HYGIENE_USERS_AGENT_INVENTORY_ID =
  'it-hygiene-user-inventories-users-dashboard-tab';

export const IT_HYGIENE_GROUPS_INVENTORY_ID =
  'it-hygiene-user-inventories-groups-dashboard-tab';
export const IT_HYGIENE_GROUPS_AGENT_INVENTORY_ID =
  'it-hygiene-user-inventories-groups-dashboard-tab';

export const CONFIGURATION_ASSESSMENT_DASHBOARD_ID = 'sca-overview-dashboard';
export const CONFIGURATION_ASSESSMENT_AGENT_DASHBOARD_ID =
  'sca-overview-dashboard';
export const CONFIGURATION_ASSESSMENT_INVENTORY_ID = 'sca-inventory-dashboard';
export const CONFIGURATION_ASSESSMENT_AGENT_INVENTORY_ID =
  'sca-inventory-dashboard';

export const VULNERABILITIES_DASHBOARD_ID =
  'vulnerabilities-overview-dashboard-tab';
export const VULNERABILITIES_AGENT_DASHBOARD_ID =
  'vulnerabilities-overview-dashboard-tab';
export const VULNERABILITIES_INVENTORY_DASHBOARD_ID =
  'vulnerabilities-inventory-dashboard-tab';
export const VULNERABILITIES_INVENTORY_AGENT_DASHBOARD_ID =
  'vulnerabilities-inventory-dashboard-tab';

// Main module tabs
export const TAB_VIEW_ID_EVENTS = 'findings';
export const TAB_VIEW_NAME_EVENTS = i18n.translate(
  'wazuh.common.moduleTabs.findings',
  {
    defaultMessage: 'Findings',
  },
);
export const TAB_VIEW_ID_DASHBOARD = 'dashboard';
export const TAB_VIEW_NAME_DASHBOARD = i18n.translate(
  'wazuh.common.moduleTabs.dashboard',
  {
    defaultMessage: 'Dashboard',
  },
);
export const TAB_VIEW_ID_RESPONSES = 'responses';
export const TAB_VIEW_NAME_RESPONSES = i18n.translate(
  'wazuh.common.moduleTabs.responses',
  {
    defaultMessage: 'Responses',
  },
);

export const TAB_NAMES = {
  cases: i18n.translate('wazuh.common.moduleTabs.cases', {
    defaultMessage: 'Cases',
  }),
  inventory: i18n.translate('wazuh.common.moduleTabs.inventory', {
    defaultMessage: 'Inventory',
  }),
  panel: i18n.translate('wazuh.common.moduleTabs.panel', {
    defaultMessage: 'Panel',
  }),
  intelligence: i18n.translate('wazuh.common.moduleTabs.intelligence', {
    defaultMessage: 'Intelligence',
  }),
  framework: i18n.translate('wazuh.common.moduleTabs.framework', {
    defaultMessage: 'Framework',
  }),
  controls: i18n.translate('wazuh.common.moduleTabs.controls', {
    defaultMessage: 'Controls',
  }),
  system: i18n.translate('wazuh.common.moduleTabs.system', {
    defaultMessage: 'System',
  }),
  software: i18n.translate('wazuh.common.moduleTabs.software', {
    defaultMessage: 'Software',
  }),
  processes: i18n.translate('wazuh.common.moduleTabs.processes', {
    defaultMessage: 'Processes',
  }),
  network: i18n.translate('wazuh.common.moduleTabs.network', {
    defaultMessage: 'Network',
  }),
  identity: i18n.translate('wazuh.common.moduleTabs.identity', {
    defaultMessage: 'Identity',
  }),
  services: i18n.translate('wazuh.common.moduleTabs.services', {
    defaultMessage: 'Services',
  }),
};

export const CTI_CVE_LINK_BASE_PATH =
  'https://cti.wazuh.com/vulnerabilities/cves/';
