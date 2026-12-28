/* eslint-disable camelcase -- keys of the indexer query DSL use snake_case */
import { getAgentReadScope, getAgentReadScopeQuery } from './agent-read-scope';

const policy = (resources: string[], effect?: string, actions?: string[]) => ({
  actions: actions ?? ['agent:read'],
  resources,
  effect,
});

describe('getAgentReadScope', () => {
  it('returns the groups and agents the policies are limited to, without duplicates', () => {
    expect(
      getAgentReadScope([
        policy(['agent:group:web', 'agent:id:001', 'group:id:other'], 'allow'),
        policy(['agent:group:web', 'agent:group:db'], 'allow'),
      ]),
    ).toEqual({ effect: 'allow', groups: ['web', 'db'], agentIds: ['001'] });
  });

  it('counts a policy without an effect yet as allow', () => {
    expect(getAgentReadScope([policy(['agent:group:web'])])).toEqual({
      effect: 'allow',
      groups: ['web'],
      agentIds: [],
    });
  });

  it('returns the agents hidden by a deny policy, even when another one allows all', () => {
    expect(
      getAgentReadScope([
        policy(['agent:id:*'], 'allow'),
        policy(['agent:group:web'], 'deny'),
      ]),
    ).toEqual({ effect: 'deny', groups: ['web'], agentIds: [] });
  });

  it.each([
    ['there are no policies', []],
    ['the resources are not agents', [policy(['group:id:web'], 'allow')]],
    ['all the groups are included', [policy(['agent:group:*'], 'allow')]],
    [
      'another policy allows all the agents',
      [
        policy(['agent:group:web'], 'allow'),
        policy(['agent:id:*', 'agent:group:*'], 'allow'),
      ],
    ],
    [
      'the limited action does not decide which agents are seen',
      [policy(['agent:group:web'], 'allow', ['agent:restart'])],
    ],
  ])('returns null when %s', (_case, policies) => {
    expect(getAgentReadScope(policies)).toBeNull();
  });
});

describe('getAgentReadScopeQuery', () => {
  it.each([
    [
      { effect: 'allow' as const, groups: ['web', 'db'], agentIds: [] },
      { terms: { 'wazuh.agent.groups': ['web', 'db'] } },
    ],
    [
      { effect: 'allow' as const, groups: [], agentIds: ['001'] },
      { terms: { 'wazuh.agent.id': ['001'] } },
    ],
    [
      { effect: 'allow' as const, groups: ['web'], agentIds: ['003'] },
      {
        bool: {
          should: [
            { terms: { 'wazuh.agent.groups': ['web'] } },
            { terms: { 'wazuh.agent.id': ['003'] } },
          ],
        },
      },
    ],
    [
      { effect: 'deny' as const, groups: ['web'], agentIds: ['003'] },
      {
        bool: {
          must_not: [
            { terms: { 'wazuh.agent.groups': ['web'] } },
            { terms: { 'wazuh.agent.id': ['003'] } },
          ],
        },
      },
    ],
  ])('builds the query for %j', (scope, query) => {
    expect(JSON.parse(getAgentReadScopeQuery(scope))).toEqual(query);
  });
});
