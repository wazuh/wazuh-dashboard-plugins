import { i18n } from '@osd/i18n';
import { isVersionLower } from '../../endpoints-summary/table/utils';

/* First version that sends inventory, FIM, SCA and vulnerability state. The
manager discards that data from older agents. */
export const MIN_FULL_SUPPORT_AGENT_VERSION = '5.0.0';

const VERSION_REGEX = /(\d+\.\d+\.\d+)/;

/**
 * Tells if an agent version is below the first version that sends the
 * inventory, FIM, SCA and vulnerability data. Accepts the raw value reported by
 * the agent (e.g. "Wazuh v4.14.11"). An unknown or malformed version is not
 * legacy, so no misleading message is shown.
 */
export function isLegacyAgentVersion(version?: string | null): boolean {
  const raw = typeof version === 'string' ? version.match(VERSION_REGEX) : null;

  return raw ? isVersionLower(raw[1], MIN_FULL_SUPPORT_AGENT_VERSION) : false;
}

export function isLegacyAgent(agent?: { version?: string | null } | null) {
  return isLegacyAgentVersion(agent?.version);
}

/**
 * Applications whose state tabs (Dashboard and Inventory) are fed by the data a legacy agent does
 * not send. Applications fed by events are left out: those agents still send them.
 */
export const LEGACY_AFFECTED_APP_IDS = [
  'it-hygiene',
  'vulnerability-detection',
  'file-integrity-monitoring',
  'configuration-assessment',
];

export const isLegacyAffectedApp = (appId?: string) =>
  Boolean(appId && LEGACY_AFFECTED_APP_IDS.includes(appId));

/**
 * Data of each affected application that a legacy agent does not send, for the title of its empty
 * state. Functions, so the locale is read when the prompt renders.
 */
const LEGACY_AFFECTED_APP_DATA: Record<string, () => string> = {
  'it-hygiene': () =>
    i18n.translate('wazuh.common.legacyAgent.emptyState.data.itHygiene', {
      defaultMessage: 'System inventory data',
    }),
  'vulnerability-detection': () =>
    i18n.translate(
      'wazuh.common.legacyAgent.emptyState.data.vulnerabilityDetection',
      { defaultMessage: 'Vulnerability data' },
    ),
  'file-integrity-monitoring': () =>
    i18n.translate(
      'wazuh.common.legacyAgent.emptyState.data.fileIntegrityMonitoring',
      { defaultMessage: 'File integrity monitoring data' },
    ),
  'configuration-assessment': () =>
    i18n.translate(
      'wazuh.common.legacyAgent.emptyState.data.configurationAssessment',
      { defaultMessage: 'Configuration assessment data' },
    ),
};

export const getLegacyAffectedAppData = (appId?: string): string =>
  (appId && LEGACY_AFFECTED_APP_DATA[appId]?.()) ||
  i18n.translate('wazuh.common.legacyAgent.emptyState.data.default', {
    defaultMessage: 'The data of this tab',
  });

/** Why a module has no data for a legacy agent, when it is not the state data itself. */
export const getLegacyAffectedAppNote = (appId?: string): string | undefined =>
  appId === 'vulnerability-detection'
    ? i18n.translate(
        'wazuh.common.legacyAgent.emptyState.note.vulnerabilities',
        {
          defaultMessage:
            'Vulnerabilities are detected from the system inventory.',
        },
      )
    : undefined;
