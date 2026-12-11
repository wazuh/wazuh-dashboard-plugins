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
