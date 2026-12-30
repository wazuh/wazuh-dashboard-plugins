/* eslint-disable camelcase -- keys of the indexer query DSL use snake_case */
import { getAgentReadLimit, isAgentReadPolicy } from './agent-read-limit';

const policy = (resources: string[], effect = 'allow', actions?: string[]) => ({
  actions: actions ?? ['agent:read'],
  resources,
  effect,
});
const allow = (...resources: string[]) => policy(resources, 'allow');
const deny = (...resources: string[]) => policy(resources, 'deny');
const groups = (...names: string[]) => ({
  terms: { 'wazuh.agent.groups': names },
});
const ids = (...agentIds: string[]) => ({
  terms: { 'wazuh.agent.id': agentIds },
});

const ALLOW_ALL = allow('agent:id:*', 'agent:group:*');
const DENY_ALL = deny('agent:id:*');

describe('getAgentReadLimit', () => {
  it.each([
    [
      'joins the agents that the policies allow, without duplicates',
      [
        allow('agent:group:web', 'agent:id:001', 'group:id:other'),
        allow('agent:group:web', 'agent:group:db'),
      ],
      { bool: { should: [groups('web', 'db'), ids('001')] } },
    ],
    [
      'takes the denied agents away when all the agents are allowed',
      [ALLOW_ALL, deny('agent:group:web', 'agent:id:003')],
      { bool: { must_not: [groups('web'), ids('003')] } },
    ],
    [
      'takes the denied agents away from the allowed ones',
      [allow('agent:group:web'), deny('agent:id:001')],
      { bool: { filter: [groups('web')], must_not: [ids('001')] } },
    ],
    [
      'joins the denied agents of several policies',
      [ALLOW_ALL, deny('agent:id:003'), deny('agent:id:001')],
      { bool: { must_not: [ids('003', '001')] } },
    ],
    [
      'ignores a deny policy that comes before the allow one',
      [deny('agent:id:001'), allow('agent:group:web')],
      groups('web'),
    ],
    [
      'adds the agents allowed after a deny policy',
      [ALLOW_ALL, deny('agent:group:web'), allow('agent:id:001')],
      {
        bool: { should: [{ bool: { must_not: [groups('web')] } }, ids('001')] },
      },
    ],
    [
      'takes agents away from a limit that already had exceptions',
      [
        ALLOW_ALL,
        deny('agent:group:web'),
        allow('agent:id:001'),
        deny('agent:id:002'),
      ],
      {
        bool: {
          filter: [
            {
              bool: {
                should: [{ bool: { must_not: [groups('web')] } }, ids('001')],
              },
            },
          ],
          must_not: [ids('002')],
        },
      },
    ],
    [
      'hides everything when the last policy denies all the agents',
      [allow('agent:group:web'), DENY_ALL],
      { match_none: {} },
    ],
    [
      'hides everything when the policies only deny',
      [deny('agent:id:001')],
      { match_none: {} },
    ],
    [
      'starts again after denying all the agents',
      [ALLOW_ALL, deny('agent:id:002'), DENY_ALL, allow('agent:group:web')],
      groups('web'),
    ],
    [
      'writes the agent IDs as the documents do',
      [allow('agent:id:1', 'agent:id:0001', 'agent:id:12', 'agent:id:1000')],
      ids('001', '012', '1000'),
    ],
    [
      'ignores the combined resources, like the API',
      [allow('agent:group:web&agent:id:001', 'agent:id:002')],
      ids('002'),
    ],
  ])('%s', (_case, policies, query) => {
    expect(JSON.parse(getAgentReadLimit(policies)!.query)).toEqual(query);
  });

  it.each([
    ['there are no policies', []],
    ['the resources are not agents', [allow('group:id:web')]],
    ['all the groups are allowed', [allow('agent:group:*')]],
    [
      'another policy allows all the agents',
      [allow('agent:group:web'), ALLOW_ALL],
    ],
    [
      'all the agents are allowed after the deny policy',
      [deny('agent:group:web'), ALLOW_ALL],
    ],
    [
      'the limited action does not decide which agents are seen',
      [policy(['agent:group:web'], 'allow', ['agent:restart'])],
    ],
    [
      'the only resources are combined ones',
      [allow('agent:group:web&agent:id:001')],
    ],
  ])('returns null when %s', (_case, policies) => {
    expect(getAgentReadLimit(policies)).toBeNull();
  });

  it.each([
    ['uses groups', [allow('agent:group:web')], true],
    ['uses groups to hide', [ALLOW_ALL, deny('agent:group:web')], true],
    ['uses only agent IDs', [allow('agent:id:001')], false],
  ])('tells whether the query %s', (_case, policies, usesGroups) => {
    expect(getAgentReadLimit(policies)!.usesGroups).toBe(usesGroups);
  });
});

describe('isAgentReadPolicy', () => {
  it.each([
    [allow('agent:group:web'), true],
    [DENY_ALL, true],
    [allow('group:id:web'), false],
    [allow('agent:group:web&agent:id:001'), false],
    [policy(['agent:id:001'], 'deny', ['agent:restart']), false],
  ])('for %j returns %s', (value, expected) => {
    expect(isAgentReadPolicy(value)).toBe(expected);
  });
});
