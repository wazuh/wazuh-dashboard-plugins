export interface AgentPolicy {
  actions: string[];
  resources: string[];
  effect?: string;
}

export interface AgentReadLimit {
  /** Document-level security query that applies the same limit to the data in the indexer. */
  query: string;
  /** Whether the query depends on the groups of the agents. */
  usesGroups: boolean;
}

interface AgentSelection {
  all: boolean;
  groups: string[];
  agentIds: string[];
}

interface AgentReadState {
  included: AgentSelection & {
    /** Limit of the previous policies, when a later one adds agents to it. */
    previous?: object;
  };
  excluded: AgentSelection;
}

/** Only this action decides which agents a user sees. */
const AGENT_READ_ACTION = 'agent:read';
const AGENT_GROUP_PREFIX = 'agent:group:';
const AGENT_ID_PREFIX = 'agent:id:';
const ALL = '*';
const GROUPS_FIELD = 'wazuh.agent.groups';
const AGENT_ID_FIELD = 'wazuh.agent.id';
const AGENT_ID_LENGTH = 3;

const EMPTY_SELECTION: AgentSelection = {
  all: false,
  groups: [],
  agentIds: [],
};
/** The API denies what no policy allows. */
const INITIAL_STATE: AgentReadState = {
  included: EMPTY_SELECTION,
  excluded: EMPTY_SELECTION,
};

const isEmpty = ({ all, groups, agentIds }: AgentSelection) =>
  !all && groups.length === 0 && agentIds.length === 0;

const union = (first: string[], second: string[]) => [
  ...new Set([...first, ...second]),
];

/** The API accepts `1` or `0001` for the agent that the documents identify as `001`. */
const normalizeAgentId = (id: string) =>
  /^\d+$/.test(id) ? id.replace(/^0+/, '').padStart(AGENT_ID_LENGTH, '0') : id;

const getSelection = (resources: string[]): AgentSelection => {
  // The API ignores the combined resources (`a&b`) when it decides which agents a user sees.
  const getIdentifiers = (prefix: string) =>
    resources
      .filter(resource => resource.startsWith(prefix))
      .filter(resource => !resource.includes('&'))
      .map(resource => resource.slice(prefix.length));
  const groups = getIdentifiers(AGENT_GROUP_PREFIX);
  const agentIds = getIdentifiers(AGENT_ID_PREFIX);

  return {
    all: groups.includes(ALL) || agentIds.includes(ALL),
    groups: union([], groups),
    agentIds: union([], agentIds.map(normalizeAgentId)),
  };
};

const getClauses = ({ groups, agentIds }: AgentSelection): object[] => [
  ...(groups.length > 0 ? [{ terms: { [GROUPS_FIELD]: groups } }] : []),
  ...(agentIds.length > 0 ? [{ terms: { [AGENT_ID_FIELD]: agentIds } }] : []),
];

const buildQuery = ({ included, excluded }: AgentReadState): object => {
  const should = [
    ...(included.previous ? [included.previous] : []),
    ...getClauses(included),
  ];

  if (!included.all && should.length === 0) {
    // eslint-disable-next-line camelcase -- key of the indexer query DSL
    return { match_none: {} };
  }

  const includedQuery = should.length === 1 ? should[0] : { bool: { should } };

  if (isEmpty(excluded)) {
    return includedQuery;
  }

  return {
    bool: {
      ...(included.all ? {} : { filter: [includedQuery] }),
      // eslint-disable-next-line camelcase -- key of the indexer query DSL
      must_not: getClauses(excluded),
    },
  };
};

const allow = (
  state: AgentReadState,
  selection: AgentSelection,
): AgentReadState => {
  const { included, excluded } = state;

  if (selection.all) {
    return { included: selection, excluded: EMPTY_SELECTION };
  }
  if (!isEmpty(excluded)) {
    return {
      included: { ...selection, previous: buildQuery(state) },
      excluded: EMPTY_SELECTION,
    };
  }

  return {
    included: {
      ...included,
      groups: union(included.groups, selection.groups),
      agentIds: union(included.agentIds, selection.agentIds),
    },
    excluded,
  };
};

const deny = (
  state: AgentReadState,
  selection: AgentSelection,
): AgentReadState => {
  const { included, excluded } = state;

  if (selection.all || (isEmpty(included) && !included.previous)) {
    return INITIAL_STATE;
  }

  return {
    included,
    excluded: {
      all: false,
      groups: union(excluded.groups, selection.groups),
      agentIds: union(excluded.agentIds, selection.agentIds),
    },
  };
};

/** Whether a policy decides which agents the user sees. */
export const isAgentReadPolicy = ({ actions, resources }: AgentPolicy) =>
  actions.includes(AGENT_READ_ACTION) && !isEmpty(getSelection(resources));

/**
 * Limit that a set of policies puts on the agents that the user sees, or `null` when they don't
 * limit them. The policies must be in the order in which the API applies them: each one adds
 * agents to the result of the previous ones (`allow`) or takes them away from it (`deny`).
 */
export const getAgentReadLimit = (
  policies: AgentPolicy[],
): AgentReadLimit | null => {
  const readPolicies = policies.filter(isAgentReadPolicy);

  if (readPolicies.length === 0) {
    return null;
  }

  const state = readPolicies.reduce(
    (current, { resources, effect }) =>
      (effect === 'deny' ? deny : allow)(current, getSelection(resources)),
    INITIAL_STATE,
  );

  if (state.included.all && isEmpty(state.excluded)) {
    return null;
  }

  const query = JSON.stringify(buildQuery(state));

  return { query, usesGroups: query.includes(`"${GROUPS_FIELD}"`) };
};
