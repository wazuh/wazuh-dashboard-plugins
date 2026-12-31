export const ACTIVE_RESPONSE_MONITOR_TYPE = 'active_response_monitor';
/** The indexer rejects a monitor of this type that runs less often. */
export const MAX_INTERVAL_SECONDS = 60;
export const DEFAULT_TIMEOUT_SECONDS = 600;

export const FINDINGS_STREAM_PREFIX = 'wazuh-findings-v5-';
/** One data stream per category. The monitors take no index pattern, so they are listed. */
export const FINDINGS_CATEGORIES = [
  'access-management',
  'applications',
  'cloud-services',
  'network-activity',
  'other',
  'security',
  'system-activity',
  'unclassified',
].map(category => `${FINDINGS_STREAM_PREFIX}${category}`);

export const FIELD_RULE_ID = 'wazuh.rule.id';
export const FIELD_RULE_TITLE = 'wazuh.rule.title';
export const FIELD_SEVERITY = 'wazuh.rule.level';
export const FIELD_AGENT_ID = 'wazuh.agent.id';
export const FIELD_AGENT_NAME = 'wazuh.agent.name';
export const FIELD_SOURCE_IP = 'source.ip';
export const FIELD_USER = 'user.name';

export const SEVERITIES = [
  'critical',
  'high',
  'medium',
  'low',
  'informational',
];

/** Fields that users look for first, in this order. */
export const COMMON_FIELDS = [
  { name: FIELD_RULE_ID, type: 'string' },
  { name: FIELD_SEVERITY, type: 'string' },
  { name: FIELD_RULE_TITLE, type: 'string' },
  { name: FIELD_SOURCE_IP, type: 'ip' },
  { name: FIELD_USER, type: 'string' },
  { name: FIELD_AGENT_NAME, type: 'string' },
  { name: 'wazuh.agent.groups', type: 'string' },
  { name: 'wazuh.rule.mitre.technique.id', type: 'string' },
  { name: 'process.name', type: 'string' },
  { name: 'file.path', type: 'string' },
];

/**
 * Executables that the agent ships, and the finding field each one acts on. The agent adds the
 * `.exe` extension on Windows, so the same name works on every operating system.
 */
export const SHIPPED_EXECUTABLES: Record<string, { requiredField: string }> = {
  'block-ip': { requiredField: FIELD_SOURCE_IP },
  'disable-account': { requiredField: FIELD_USER },
};

/** The indexer keeps the execution records this long by default. */
export const RUNS_WINDOW = 'now-3d';
export const PREVIEW_WINDOW_DAYS = 7;
