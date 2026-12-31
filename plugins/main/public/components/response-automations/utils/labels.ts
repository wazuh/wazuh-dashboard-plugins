import { i18n } from '@osd/i18n';
import {
  FIELD_AGENT_NAME,
  FIELD_RULE_ID,
  FIELD_RULE_TITLE,
  FIELD_SEVERITY,
  FIELD_SOURCE_IP,
  FIELD_USER,
  FINDINGS_STREAM_PREFIX,
} from '../constants';
import type { ConditionOperator, ResponseLocation } from '../types';

/**
 * Titles of the ruleset end with the values that each event fills in, such as
 * `SQL injection strings in URI - {{source.address}}`. They say nothing about the rule.
 */
export const cleanRuleTitle = (title: string): string =>
  title.replace(/\s*(-\s*)?\{\{.*$/, '').trim() || title;

const FIELD_LABELS: Record<string, string> = {
  [FIELD_RULE_ID]: i18n.translate('wazuh.responseAutomations.fields.rule', {
    defaultMessage: 'Detection rule',
  }),
  [FIELD_SEVERITY]: i18n.translate(
    'wazuh.responseAutomations.fields.severity',
    { defaultMessage: 'Severity' },
  ),
  [FIELD_RULE_TITLE]: i18n.translate(
    'wazuh.responseAutomations.fields.ruleTitle',
    { defaultMessage: 'Finding title' },
  ),
  [FIELD_SOURCE_IP]: i18n.translate(
    'wazuh.responseAutomations.fields.sourceIp',
    { defaultMessage: 'Source IP' },
  ),
  [FIELD_USER]: i18n.translate('wazuh.responseAutomations.fields.user', {
    defaultMessage: 'User name',
  }),
  [FIELD_AGENT_NAME]: i18n.translate(
    'wazuh.responseAutomations.fields.agentName',
    { defaultMessage: 'Agent name' },
  ),
  'wazuh.agent.groups': i18n.translate(
    'wazuh.responseAutomations.fields.agentGroup',
    { defaultMessage: 'Agent group' },
  ),
  'wazuh.rule.mitre.technique.id': i18n.translate(
    'wazuh.responseAutomations.fields.mitreTechnique',
    { defaultMessage: 'MITRE ATT&CK technique ID' },
  ),
  'process.name': i18n.translate('wazuh.responseAutomations.fields.process', {
    defaultMessage: 'Process name',
  }),
  'file.path': i18n.translate('wazuh.responseAutomations.fields.filePath', {
    defaultMessage: 'File path',
  }),
};

/** Name of a field in the user's words, or the field itself when it has none. */
export const getFieldLabel = (field: string): string =>
  FIELD_LABELS[field] ?? field;

export const OPERATOR_LABELS: Record<ConditionOperator, string> = {
  is: i18n.translate('wazuh.responseAutomations.operators.is', {
    defaultMessage: 'is',
  }),
  // eslint-disable-next-line camelcase -- value of the operator
  is_not: i18n.translate('wazuh.responseAutomations.operators.isNot', {
    defaultMessage: 'is not',
  }),
  contains: i18n.translate('wazuh.responseAutomations.operators.contains', {
    defaultMessage: 'contains',
  }),
};

export const LOCATION_LABELS: Record<ResponseLocation, string> = {
  local: i18n.translate('wazuh.responseAutomations.locations.local', {
    defaultMessage: 'The agent that reported the finding',
  }),
  'defined-agent': i18n.translate(
    'wazuh.responseAutomations.locations.definedAgent',
    { defaultMessage: 'One specific agent' },
  ),
  all: i18n.translate('wazuh.responseAutomations.locations.all', {
    defaultMessage: 'Every agent',
  }),
};

/** `wazuh-findings-v5-access-management` as `Access management`. */
export const getCategoryLabel = (stream: string): string => {
  const words = stream.replace(FINDINGS_STREAM_PREFIX, '').replace(/-/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export const TIME_UNITS = [
  { seconds: 1, id: 'seconds' },
  { seconds: 60, id: 'minutes' },
  { seconds: 3600, id: 'hours' },
] as const;

/** Largest unit that holds the time without decimals. */
export const splitDuration = (
  seconds: number,
): { value: number; unitSeconds: number } => {
  const unit = [...TIME_UNITS]
    .reverse()
    .find(item => seconds > 0 && seconds % item.seconds === 0);
  const unitSeconds = unit?.seconds ?? 1;
  return { value: seconds / unitSeconds, unitSeconds };
};

export const formatDuration = (seconds: number): string => {
  const { value, unitSeconds } = splitDuration(seconds);
  if (unitSeconds === 3600) {
    return i18n.translate('wazuh.responseAutomations.duration.hours', {
      defaultMessage: '{value, plural, one {# hour} other {# hours}}',
      values: { value },
    });
  }
  if (unitSeconds === 60) {
    return i18n.translate('wazuh.responseAutomations.duration.minutes', {
      defaultMessage: '{value, plural, one {# minute} other {# minutes}}',
      values: { value },
    });
  }
  return i18n.translate('wazuh.responseAutomations.duration.seconds', {
    defaultMessage: '{value, plural, one {# second} other {# seconds}}',
    values: { value },
  });
};

/** The monitor continues from its last check, so it catches up on what it missed. */
export const REPLAY_NOTICE = i18n.translate(
  'wazuh.responseAutomations.labels.replayNotice',
  {
    defaultMessage:
      'It also runs on the matching findings that arrived while it was off.',
  },
);
