import { i18n } from '@osd/i18n';
import { WAZUH_FIELD } from './wazuh-fields';

/**
 * Readable names for the field policy shown on the Privacy settings tab.
 *
 * The policy is keyed by internal ids (`wazuh.agent.host.ip`, `get_agents/ip`, `finding1`...) that
 * an admin cannot be expected to decode, so the settings page shows each one under a translated
 * label, inside a group, with the id kept as secondary text. Ids missing here (custom fields an
 * admin added) fall into the `other` group and show the id itself.
 *
 * Every id in the server's `FIELD_POLICY_DEFAULTS` must have an entry:
 * `server/tools/field-policy-labels-coverage.test.ts` fails otherwise, so a new default cannot
 * ship as an unlabelled id. Only the browser imports this module; the server only tests it.
 */

export type FieldPolicyGroupId =
  | 'agents'
  | 'hosts'
  | 'users'
  | 'network'
  | 'processes'
  | 'software'
  | 'vulnerabilities'
  | 'events'
  | 'detectionRules'
  | 'configurationAssessment'
  | 'securityAnalytics'
  | 'threatIntel'
  | 'cluster'
  | 'other';

export interface FieldPolicyGroup {
  id: FieldPolicyGroupId;
  label: string;
}

/** Display order of the groups. `other` stays last: it holds whatever the catalog does not know. */
export const FIELD_POLICY_GROUPS: ReadonlyArray<FieldPolicyGroup> = [
  {
    id: 'agents',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.group.agents',
      {
        defaultMessage: 'Agents',
      },
    ),
  },
  {
    id: 'hosts',
    label: i18n.translate('wazuhAiAssistant.settings.fieldPolicy.group.hosts', {
      defaultMessage: 'Hosts',
    }),
  },
  {
    id: 'users',
    label: i18n.translate('wazuhAiAssistant.settings.fieldPolicy.group.users', {
      defaultMessage: 'Users and groups',
    }),
  },
  {
    id: 'network',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.group.network',
      { defaultMessage: 'Network' },
    ),
  },
  {
    id: 'processes',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.group.processes',
      { defaultMessage: 'Processes and services' },
    ),
  },
  {
    id: 'software',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.group.software',
      { defaultMessage: 'Software and registry' },
    ),
  },
  {
    id: 'vulnerabilities',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.group.vulnerabilities',
      { defaultMessage: 'Vulnerabilities' },
    ),
  },
  {
    id: 'events',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.group.events',
      {
        defaultMessage: 'Events',
      },
    ),
  },
  {
    id: 'detectionRules',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.group.detectionRules',
      { defaultMessage: 'Detection rules' },
    ),
  },
  {
    id: 'configurationAssessment',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.group.configurationAssessment',
      { defaultMessage: 'Configuration assessment' },
    ),
  },
  {
    id: 'securityAnalytics',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.group.securityAnalytics',
      { defaultMessage: 'Detectors and correlations' },
    ),
  },
  {
    id: 'threatIntel',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.group.threatIntel',
      { defaultMessage: 'Threat intelligence' },
    ),
  },
  {
    id: 'cluster',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.group.cluster',
      { defaultMessage: 'Cluster and metrics' },
    ),
  },
  {
    id: 'other',
    label: i18n.translate('wazuhAiAssistant.settings.fieldPolicy.group.other', {
      defaultMessage: 'Other fields',
    }),
  },
];

export interface FieldPolicyFieldLabel {
  group: FieldPolicyGroupId;
  label: string;
}

/** Readable label and group per field policy id, matched exactly (wildcard ids included). */
export const FIELD_POLICY_FIELD_LABELS: Readonly<
  Record<string, FieldPolicyFieldLabel>
> = {
  // Agents
  [WAZUH_FIELD.AGENT_NAME]: {
    group: 'agents',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.agentName',
      { defaultMessage: 'Agent name' },
    ),
  },
  [WAZUH_FIELD.AGENT_IP]: {
    group: 'agents',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.agentIp',
      { defaultMessage: 'Agent IP address' },
    ),
  },
  [WAZUH_FIELD.AGENT_ID]: {
    group: 'agents',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.agentId',
      { defaultMessage: 'Agent ID' },
    ),
  },
  'get_agents/name': {
    group: 'agents',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.agentListName',
      { defaultMessage: 'Agent name (agent list)' },
    ),
  },
  'get_agents/ip': {
    group: 'agents',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.agentListIp',
      { defaultMessage: 'Agent IP address (agent list)' },
    ),
  },
  'wazuh.agent.register.ip': {
    group: 'agents',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.agentRegisterIp',
      { defaultMessage: 'Agent registration IP address' },
    ),
  },
  'wazuh.agent.host.os.*': {
    group: 'agents',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.agentOs',
      { defaultMessage: 'Agent operating system (all fields)' },
    ),
  },
  'wazuh.agent.host.architecture': {
    group: 'agents',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.agentArchitecture',
      { defaultMessage: 'Agent architecture' },
    ),
  },
  'wazuh.agent.groups': {
    group: 'agents',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.agentGroups',
      { defaultMessage: 'Agent groups' },
    ),
  },
  'wazuh.agent.status': {
    group: 'agents',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.agentStatus',
      { defaultMessage: 'Agent status' },
    ),
  },
  'wazuh.agent.status_code': {
    group: 'agents',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.agentStatusCode',
      { defaultMessage: 'Agent status code' },
    ),
  },
  'wazuh.agent.version': {
    group: 'agents',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.agentVersion',
      { defaultMessage: 'Agent version' },
    ),
  },
  'wazuh.agent.last_seen': {
    group: 'agents',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.agentLastSeen',
      { defaultMessage: 'Agent last seen' },
    ),
  },
  'wazuh.agent.registered_at': {
    group: 'agents',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.agentRegisteredAt',
      { defaultMessage: 'Agent registration date' },
    ),
  },
  'wazuh.agent.disconnected_at': {
    group: 'agents',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.agentDisconnectedAt',
      { defaultMessage: 'Agent disconnection date' },
    ),
  },
  'wazuh.agent.config.hash.md5': {
    group: 'agents',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.agentConfigHash',
      { defaultMessage: 'Agent configuration checksum' },
    ),
  },
  'wazuh.agent.config.group.hash.md5': {
    group: 'agents',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.agentGroupConfigHash',
      { defaultMessage: 'Agent group configuration checksum' },
    ),
  },
  'wazuh.agent.config.group.synced': {
    group: 'agents',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.agentGroupConfigSynced',
      { defaultMessage: 'Agent group configuration synced' },
    ),
  },

  // Hosts
  'host.hostname': {
    group: 'hosts',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.hostName',
      { defaultMessage: 'Host name' },
    ),
  },
  'host.os.name': {
    group: 'hosts',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.hostOsName',
      { defaultMessage: 'Operating system name' },
    ),
  },
  'host.os.version': {
    group: 'hosts',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.hostOsVersion',
      { defaultMessage: 'Operating system version' },
    ),
  },
  'host.os.platform': {
    group: 'hosts',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.hostOsPlatform',
      { defaultMessage: 'Operating system platform' },
    ),
  },
  'host.cpu.name': {
    group: 'hosts',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.hostCpuName',
      { defaultMessage: 'CPU model' },
    ),
  },
  'host.cpu.cores': {
    group: 'hosts',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.hostCpuCores',
      { defaultMessage: 'CPU cores' },
    ),
  },
  'host.memory.total': {
    group: 'hosts',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.hostMemoryTotal',
      { defaultMessage: 'Total memory' },
    ),
  },
  'host.architecture': {
    group: 'hosts',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.hostArchitecture',
      { defaultMessage: 'Host architecture' },
    ),
  },

  // Users and groups
  'source.user.name': {
    group: 'users',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.sourceUserName',
      { defaultMessage: 'Source user name' },
    ),
  },
  'destination.user.name': {
    group: 'users',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.destinationUserName',
      { defaultMessage: 'Destination user name' },
    ),
  },
  'file.owner': {
    group: 'users',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.fileOwner',
      { defaultMessage: 'File owner' },
    ),
  },
  'user.name': {
    group: 'users',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.userName',
      { defaultMessage: 'User name' },
    ),
  },
  'group.name': {
    group: 'users',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.groupName',
      { defaultMessage: 'Group name' },
    ),
  },
  'group.users': {
    group: 'users',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.groupUsers',
      { defaultMessage: 'Group members' },
    ),
  },
  'user.groups': {
    group: 'users',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.userGroups',
      { defaultMessage: 'User group IDs' },
    ),
  },
  'user.type': {
    group: 'users',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.userType',
      { defaultMessage: 'User type' },
    ),
  },
  'user.shell': {
    group: 'users',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.userShell',
      { defaultMessage: 'User login shell' },
    ),
  },
  'group.id': {
    group: 'users',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.groupId',
      { defaultMessage: 'Group ID' },
    ),
  },
  'login.status': {
    group: 'users',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.loginStatus',
      { defaultMessage: 'Login status' },
    ),
  },

  // Network
  'source.ip': {
    group: 'network',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.sourceIp',
      { defaultMessage: 'Source IP address' },
    ),
  },
  'destination.ip': {
    group: 'network',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.destinationIp',
      { defaultMessage: 'Destination IP address' },
    ),
  },
  'source.port': {
    group: 'network',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.sourcePort',
      { defaultMessage: 'Source port' },
    ),
  },
  'destination.port': {
    group: 'network',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.destinationPort',
      { defaultMessage: 'Destination port' },
    ),
  },
  'network.transport': {
    group: 'network',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.networkTransport',
      { defaultMessage: 'Transport protocol' },
    ),
  },
  'interface.name': {
    group: 'network',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.interfaceName',
      { defaultMessage: 'Network interface name' },
    ),
  },
  'interface.type': {
    group: 'network',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.interfaceType',
      { defaultMessage: 'Network interface type' },
    ),
  },
  'interface.state': {
    group: 'network',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.interfaceState',
      { defaultMessage: 'Network interface state' },
    ),
  },
  'network.ip': {
    group: 'network',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.networkIp',
      { defaultMessage: 'Interface IP address' },
    ),
  },
  'network.gateway': {
    group: 'network',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.networkGateway',
      { defaultMessage: 'Default gateway' },
    ),
  },
  'network.netmask': {
    group: 'network',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.networkNetmask',
      { defaultMessage: 'Network mask' },
    ),
  },
  'network.dhcp': {
    group: 'network',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.networkDhcp',
      { defaultMessage: 'DHCP enabled' },
    ),
  },
  'network.type': {
    group: 'network',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.networkType',
      { defaultMessage: 'Network address type' },
    ),
  },

  // Processes and services
  'process.command_line': {
    group: 'processes',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.processCommandLine',
      { defaultMessage: 'Process command line' },
    ),
  },
  'process.name': {
    group: 'processes',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.processName',
      { defaultMessage: 'Process name' },
    ),
  },
  'process.state': {
    group: 'processes',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.processState',
      { defaultMessage: 'Process state' },
    ),
  },
  'service.name': {
    group: 'processes',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.serviceName',
      { defaultMessage: 'Service name' },
    ),
  },
  'service.state': {
    group: 'processes',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.serviceState',
      { defaultMessage: 'Service state' },
    ),
  },
  'service.sub_state': {
    group: 'processes',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.serviceSubState',
      { defaultMessage: 'Service sub-state' },
    ),
  },
  'service.enabled': {
    group: 'processes',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.serviceEnabled',
      { defaultMessage: 'Service enabled' },
    ),
  },
  'service.start_type': {
    group: 'processes',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.serviceStartType',
      { defaultMessage: 'Service start type' },
    ),
  },
  'service.type': {
    group: 'processes',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.serviceType',
      { defaultMessage: 'Service type' },
    ),
  },

  // Software and registry
  'package.name': {
    group: 'software',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.packageName',
      { defaultMessage: 'Package name' },
    ),
  },
  'package.version': {
    group: 'software',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.packageVersion',
      { defaultMessage: 'Package version' },
    ),
  },
  'package.vendor': {
    group: 'software',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.packageVendor',
      { defaultMessage: 'Package vendor' },
    ),
  },
  'package.type': {
    group: 'software',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.packageType',
      { defaultMessage: 'Package type' },
    ),
  },
  'package.architecture': {
    group: 'software',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.packageArchitecture',
      { defaultMessage: 'Package architecture' },
    ),
  },
  'package.hotfix.name': {
    group: 'software',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.packageHotfix',
      { defaultMessage: 'Installed hotfix' },
    ),
  },
  'package.enabled': {
    group: 'software',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.packageEnabled',
      { defaultMessage: 'Browser extension enabled' },
    ),
  },
  'browser.name': {
    group: 'software',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.browserName',
      { defaultMessage: 'Browser name' },
    ),
  },
  'registry.hive': {
    group: 'software',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.registryHive',
      { defaultMessage: 'Registry hive' },
    ),
  },
  'registry.key': {
    group: 'software',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.registryKey',
      { defaultMessage: 'Registry key' },
    ),
  },
  'registry.value': {
    group: 'software',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.registryValue',
      { defaultMessage: 'Registry value name' },
    ),
  },
  'registry.data.type': {
    group: 'software',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.registryDataType',
      { defaultMessage: 'Registry value type' },
    ),
  },

  // Vulnerabilities
  'vulnerability.id': {
    group: 'vulnerabilities',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.vulnerabilityId',
      { defaultMessage: 'Vulnerability ID' },
    ),
  },
  'vulnerability.severity': {
    group: 'vulnerabilities',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.vulnerabilitySeverity',
      { defaultMessage: 'Vulnerability severity' },
    ),
  },
  'vulnerability.score.base': {
    group: 'vulnerabilities',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.vulnerabilityScore',
      { defaultMessage: 'Vulnerability base score' },
    ),
  },
  'vulnerability.description': {
    group: 'vulnerabilities',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.vulnerabilityDescription',
      { defaultMessage: 'Vulnerability description' },
    ),
  },
  'vulnerability.scanner.condition': {
    group: 'vulnerabilities',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.vulnerabilityCondition',
      { defaultMessage: 'Vulnerability detection condition' },
    ),
  },

  // Events
  'event.category': {
    group: 'events',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.eventCategory',
      { defaultMessage: 'Event category' },
    ),
  },
  'event.action': {
    group: 'events',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.eventAction',
      { defaultMessage: 'Event action' },
    ),
  },
  'event.outcome': {
    group: 'events',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.eventOutcome',
      { defaultMessage: 'Event outcome' },
    ),
  },

  // Detection rules
  [WAZUH_FIELD.RULE_TITLE]: {
    group: 'detectionRules',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.ruleTitle',
      { defaultMessage: 'Rule title' },
    ),
  },
  'wazuh.rule.description': {
    group: 'detectionRules',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.ruleDescription',
      { defaultMessage: 'Rule description' },
    ),
  },
  [WAZUH_FIELD.RULE_CATEGORY]: {
    group: 'detectionRules',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.ruleCategory',
      { defaultMessage: 'Rule category' },
    ),
  },
  [WAZUH_FIELD.RULE_TAGS]: {
    group: 'detectionRules',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.ruleTags',
      { defaultMessage: 'Rule tags' },
    ),
  },
  'wazuh.rule.compliance.*': {
    group: 'detectionRules',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.ruleCompliance',
      { defaultMessage: 'Compliance requirements (all frameworks)' },
    ),
  },
  [WAZUH_FIELD.RULE_MITRE_TECHNIQUE_ID]: {
    group: 'detectionRules',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.mitreTechniqueId',
      { defaultMessage: 'MITRE ATT&CK technique ID' },
    ),
  },
  [WAZUH_FIELD.RULE_MITRE_TECHNIQUE_NAME]: {
    group: 'detectionRules',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.mitreTechniqueName',
      { defaultMessage: 'MITRE ATT&CK technique name' },
    ),
  },
  [WAZUH_FIELD.RULE_MITRE_TACTIC]: {
    group: 'detectionRules',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.mitreTactic',
      { defaultMessage: 'MITRE ATT&CK tactic' },
    ),
  },
  [WAZUH_FIELD.RULE_MITRE_TACTIC_NAME]: {
    group: 'detectionRules',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.mitreTacticName',
      { defaultMessage: 'MITRE ATT&CK tactic name' },
    ),
  },
  'document.metadata.description': {
    group: 'detectionRules',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.contentDescription',
      { defaultMessage: 'Rule or decoder description' },
    ),
  },
  'document.id': {
    group: 'detectionRules',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.contentDocumentId',
      { defaultMessage: 'Rule document ID' },
    ),
  },

  // Configuration assessment
  'policy.id': {
    group: 'configurationAssessment',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.policyId',
      { defaultMessage: 'Policy ID' },
    ),
  },
  'policy.name': {
    group: 'configurationAssessment',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.policyName',
      { defaultMessage: 'Policy name' },
    ),
  },
  'check.id': {
    group: 'configurationAssessment',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.checkId',
      { defaultMessage: 'Check ID' },
    ),
  },
  'check.name': {
    group: 'configurationAssessment',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.checkName',
      { defaultMessage: 'Check name' },
    ),
  },
  'check.result': {
    group: 'configurationAssessment',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.checkResult',
      { defaultMessage: 'Check result' },
    ),
  },
  'check.rationale': {
    group: 'configurationAssessment',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.checkRationale',
      { defaultMessage: 'Check rationale' },
    ),
  },
  'check.remediation': {
    group: 'configurationAssessment',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.checkRemediation',
      { defaultMessage: 'Check remediation' },
    ),
  },

  // Detectors and correlations
  monitor_id: {
    group: 'securityAnalytics',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.monitorId',
      { defaultMessage: 'Detector monitor ID' },
    ),
  },
  monitor_name: {
    group: 'securityAnalytics',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.monitorName',
      { defaultMessage: 'Detector monitor name' },
    ),
  },
  execution_id: {
    group: 'securityAnalytics',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.executionId',
      { defaultMessage: 'Detector run ID' },
    ),
  },
  related_doc_ids: {
    group: 'securityAnalytics',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.relatedDocIds',
      { defaultMessage: 'Related event IDs' },
    ),
  },
  correlated_doc_ids: {
    group: 'securityAnalytics',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.correlatedDocIds',
      { defaultMessage: 'Correlated document IDs' },
    ),
  },
  'queries.id': {
    group: 'securityAnalytics',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.queryId',
      { defaultMessage: 'Detection query ID' },
    ),
  },
  'queries.name': {
    group: 'securityAnalytics',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.queryName',
      { defaultMessage: 'Detection query name' },
    ),
  },
  'queries.query': {
    group: 'securityAnalytics',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.queryBody',
      { defaultMessage: 'Detection query' },
    ),
  },
  'queries.tags': {
    group: 'securityAnalytics',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.queryTags',
      { defaultMessage: 'Detection query tags' },
    ),
  },
  'queries.query_field_names': {
    group: 'securityAnalytics',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.queryFieldNames',
      { defaultMessage: 'Detection query field names' },
    ),
  },
  'rule.metadata.title': {
    group: 'securityAnalytics',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.prepackagedRuleTitle',
      { defaultMessage: 'Pre-packaged rule title' },
    ),
  },
  'rule.metadata.author': {
    group: 'securityAnalytics',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.prepackagedRuleAuthor',
      { defaultMessage: 'Pre-packaged rule author' },
    ),
  },
  'rule.metadata.date': {
    group: 'securityAnalytics',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.prepackagedRuleDate',
      { defaultMessage: 'Pre-packaged rule creation date' },
    ),
  },
  'rule.metadata.modified': {
    group: 'securityAnalytics',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.prepackagedRuleModified',
      { defaultMessage: 'Pre-packaged rule modification date' },
    ),
  },
  'rule.metadata.references': {
    group: 'securityAnalytics',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.prepackagedRuleReferences',
      { defaultMessage: 'Pre-packaged rule references' },
    ),
  },
  'rule.category': {
    group: 'securityAnalytics',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.prepackagedRuleCategory',
      { defaultMessage: 'Pre-packaged rule category' },
    ),
  },
  'rule.level': {
    group: 'securityAnalytics',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.prepackagedRuleLevel',
      { defaultMessage: 'Pre-packaged rule level' },
    ),
  },
  'rule.status': {
    group: 'securityAnalytics',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.prepackagedRuleStatus',
      { defaultMessage: 'Pre-packaged rule status' },
    ),
  },
  'rule.queries.value': {
    group: 'securityAnalytics',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.prepackagedRuleQuery',
      { defaultMessage: 'Pre-packaged rule query' },
    ),
  },
  'rule.document.id': {
    group: 'securityAnalytics',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.prepackagedRuleDocumentId',
      { defaultMessage: 'Pre-packaged rule document ID' },
    ),
  },
  'rule.space': {
    group: 'securityAnalytics',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.prepackagedRuleSpace',
      { defaultMessage: 'Pre-packaged rule space' },
    ),
  },
  root: {
    group: 'securityAnalytics',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.correlationRoot',
      { defaultMessage: 'Correlation root' },
    ),
  },
  counter: {
    group: 'securityAnalytics',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.correlationCounter',
      { defaultMessage: 'Correlation score counter' },
    ),
  },
  finding1: {
    group: 'securityAnalytics',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.correlationFirstFinding',
      { defaultMessage: 'First correlated finding' },
    ),
  },
  finding2: {
    group: 'securityAnalytics',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.correlationSecondFinding',
      { defaultMessage: 'Second correlated finding' },
    ),
  },
  logType: {
    group: 'securityAnalytics',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.correlationLogType',
      { defaultMessage: 'Correlation log type' },
    ),
  },

  // Threat intelligence: CVE and indicator feeds
  'document.cveMetadata.cveId': {
    group: 'threatIntel',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.cveId',
      { defaultMessage: 'CVE ID' },
    ),
  },
  'document.cveMetadata.assignerShortName': {
    group: 'threatIntel',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.cveAssigner',
      { defaultMessage: 'CVE assigner' },
    ),
  },
  'document.cveMetadata.state': {
    group: 'threatIntel',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.cveState',
      { defaultMessage: 'CVE state' },
    ),
  },
  'document.dataType': {
    group: 'threatIntel',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.feedDataType',
      { defaultMessage: 'Feed record data type' },
    ),
  },
  'document.dataVersion': {
    group: 'threatIntel',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.feedDataVersion',
      { defaultMessage: 'Feed record data version' },
    ),
  },
  'document.name': {
    group: 'threatIntel',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.indicatorName',
      { defaultMessage: 'Indicator or content name' },
    ),
  },
  'document.provider': {
    group: 'threatIntel',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.indicatorProvider',
      { defaultMessage: 'Indicator provider' },
    ),
  },
  'document.type': {
    group: 'threatIntel',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.indicatorType',
      { defaultMessage: 'Indicator type' },
    ),
  },
  'document.tags': {
    group: 'threatIntel',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.indicatorTags',
      { defaultMessage: 'Indicator tags' },
    ),
  },
  'document.feed.name': {
    group: 'threatIntel',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.feedName',
      { defaultMessage: 'Feed name' },
    ),
  },
  'document.software.name': {
    group: 'threatIntel',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.indicatorSoftwareName',
      { defaultMessage: 'Related software name' },
    ),
  },
  'document.software.type': {
    group: 'threatIntel',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.indicatorSoftwareType',
      { defaultMessage: 'Related software type' },
    ),
  },
  'document.software.alias': {
    group: 'threatIntel',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.indicatorSoftwareAlias',
      { defaultMessage: 'Related software alias' },
    ),
  },
  'hash.sha256': {
    group: 'threatIntel',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.indicatorSha256',
      { defaultMessage: 'Indicator SHA-256 hash' },
    ),
  },

  // Threat intelligence: content sync status, written by the content manager service
  name: {
    group: 'threatIntel',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.contentSyncName',
      { defaultMessage: 'Content consumer or job name' },
    ),
  },
  context: {
    group: 'threatIntel',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.contentSyncContext',
      { defaultMessage: 'Content subscription context' },
    ),
  },
  resource: {
    group: 'threatIntel',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.contentSyncResource',
      { defaultMessage: 'Content source URL' },
    ),
  },
  status: {
    group: 'threatIntel',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.contentSyncStatus',
      { defaultMessage: 'Content sync status' },
    ),
  },
  is_public: {
    group: 'threatIntel',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.contentSyncIsPublic',
      { defaultMessage: 'Public content' },
    ),
  },
  local_offset: {
    group: 'threatIntel',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.contentSyncLocalOffset',
      { defaultMessage: 'Local content offset' },
    ),
  },
  remote_offset: {
    group: 'threatIntel',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.contentSyncRemoteOffset',
      { defaultMessage: 'Remote content offset' },
    ),
  },
  updated_at: {
    group: 'threatIntel',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.contentSyncUpdatedAt',
      { defaultMessage: 'Content last updated' },
    ),
  },
  last_checked_at: {
    group: 'threatIntel',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.contentSyncLastCheckedAt',
      { defaultMessage: 'Content last checked' },
    ),
  },
  pending_sync_phases: {
    group: 'threatIntel',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.contentSyncPendingPhases',
      { defaultMessage: 'Pending content sync steps' },
    ),
  },
  job_type: {
    group: 'threatIntel',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.contentSyncJobType',
      { defaultMessage: 'Content job type' },
    ),
  },
  enabled: {
    group: 'threatIntel',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.contentSyncEnabled',
      { defaultMessage: 'Content job enabled' },
    ),
  },

  // Cluster and metrics
  'wazuh.cluster.name': {
    group: 'cluster',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.clusterName',
      { defaultMessage: 'Cluster name' },
    ),
  },
  'wazuh.cluster.node': {
    group: 'cluster',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.clusterNode',
      { defaultMessage: 'Cluster node name' },
    ),
  },
  'wazuh.cluster.*': {
    group: 'cluster',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.clusterOther',
      { defaultMessage: 'Other cluster fields' },
    ),
  },
  'wazuh.schema.version': {
    group: 'cluster',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.schemaVersion',
      { defaultMessage: 'Schema version' },
    ),
  },
  'wazuh.space.name': {
    group: 'cluster',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.spaceName',
      { defaultMessage: 'Space name' },
    ),
  },
  'event.module': {
    group: 'cluster',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.metricsModule',
      { defaultMessage: 'Metrics module' },
    ),
  },
  'event.kind': {
    group: 'cluster',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.eventKind',
      { defaultMessage: 'Event kind' },
    ),
  },
  'metric.name': {
    group: 'cluster',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.metricName',
      { defaultMessage: 'Metric name' },
    ),
  },
  'metric.type': {
    group: 'cluster',
    label: i18n.translate(
      'wazuhAiAssistant.settings.fieldPolicy.fieldLabel.metricType',
      { defaultMessage: 'Metric type' },
    ),
  },
};

/**
 * The label and group to show for a field policy id. An id the catalog does not know (a custom
 * field) goes to `other` with no label, and the caller shows the id itself.
 */
export function describeFieldPolicyField(field: string): {
  group: FieldPolicyGroupId;
  label?: string;
} {
  const known = Object.prototype.hasOwnProperty.call(
    FIELD_POLICY_FIELD_LABELS,
    field,
  )
    ? FIELD_POLICY_FIELD_LABELS[field]
    : undefined;
  return known ?? { group: 'other' };
}
