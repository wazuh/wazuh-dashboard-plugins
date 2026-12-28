export interface AgentPolicy {
  actions: string[];
  resources: string[];
  effect?: string;
}

export interface AgentReadScope {
  effect: 'allow' | 'deny';
  groups: string[];
  agentIds: string[];
}

/** Only this action decides which agents a user sees. */
const AGENT_READ_ACTION = 'agent:read';
const AGENT_GROUP_PREFIX = 'agent:group:';
const AGENT_ID_PREFIX = 'agent:id:';
const ALL = '*';

const getIdentifiers = (resources: string[], prefix: string): string[] => [
  ...new Set(
    resources
      .filter(resource => resource.startsWith(prefix))
      .map(resource => resource.slice(prefix.length)),
  ),
];

/**
 * Agents and groups that a set of policies limits the user to (`allow`) or hides from the user
 * (`deny`). Returns `null` when the policies don't limit which agents the user sees. A policy
 * without an effect yet, as in the creation form, counts as `allow`.
 */
export const getAgentReadScope = (
  policies: AgentPolicy[],
): AgentReadScope | null => {
  const readPolicies = policies.filter(({ actions }) =>
    actions.includes(AGENT_READ_ACTION),
  );

  for (const effect of ['allow', 'deny'] as const) {
    const resources = readPolicies
      .filter(policy => (policy.effect || 'allow') === effect)
      .flatMap(policy => policy.resources);
    const groups = getIdentifiers(resources, AGENT_GROUP_PREFIX);
    const agentIds = getIdentifiers(resources, AGENT_ID_PREFIX);
    const includesAll = groups.includes(ALL) || agentIds.includes(ALL);

    if (!includesAll && (groups.length > 0 || agentIds.length > 0)) {
      return { effect, groups, agentIds };
    }
  }

  return null;
};

/** Document-level security query that applies the same limit to the data in the indexer. */
export const getAgentReadScopeQuery = ({
  effect,
  groups,
  agentIds,
}: AgentReadScope): string => {
  const clauses = [
    ...(groups.length > 0 ? [{ terms: { 'wazuh.agent.groups': groups } }] : []),
    ...(agentIds.length > 0 ? [{ terms: { 'wazuh.agent.id': agentIds } }] : []),
  ];

  if (effect === 'deny') {
    // eslint-disable-next-line camelcase -- key of the indexer query DSL
    return JSON.stringify({ bool: { must_not: clauses } });
  }

  return JSON.stringify(
    clauses.length === 1 ? clauses[0] : { bool: { should: clauses } },
  );
};
