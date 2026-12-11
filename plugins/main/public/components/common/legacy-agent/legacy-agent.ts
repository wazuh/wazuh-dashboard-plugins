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
