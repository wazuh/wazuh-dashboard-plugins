import { buildQuery, parseMonitorConditions, parseQuery } from './conditions';
import type { Condition, ConditionMatch } from '../types';

const RULE: Condition = {
  field: 'wazuh.rule.id',
  operator: 'is',
  values: ['abc-1'],
};

describe('buildQuery', () => {
  it('puts every condition in one query', () => {
    expect(
      buildQuery(
        [
          RULE,
          { field: 'wazuh.rule.level', operator: 'is_not', values: ['low'] },
        ],
        'all',
      ),
    ).toBe('(wazuh.rule.id:"abc-1") AND (NOT (wazuh.rule.level:"low"))');
  });

  it('matches any of the values of a condition', () => {
    expect(buildQuery([{ ...RULE, values: ['a', 'b'] }], 'all')).toBe(
      '((wazuh.rule.id:"a" OR wazuh.rule.id:"b"))',
    );
  });

  it('escapes the characters that would change the query', () => {
    expect(
      buildQuery(
        [
          { field: 'user.name', operator: 'is', values: ['a" OR *:* \\'] },
          { field: 'file.path', operator: 'contains', values: ['a b*(c)'] },
        ],
        'any',
      ),
    ).toBe('(user.name:"a\\" OR *:* \\\\") OR (file.path:*a\\ b\\*\\(c\\)*)');
  });
});

describe('parseQuery', () => {
  const cases: [string, Condition[], ConditionMatch][] = [
    ['one condition', [RULE], 'all'],
    ['several values', [{ ...RULE, values: ['a', 'b'] }], 'all'],
    [
      'all with a negation of several values',
      [RULE, { field: 'user.name', operator: 'is_not', values: ['x', 'y'] }],
      'all',
    ],
    ['any', [RULE, { ...RULE, values: ['z'] }], 'any'],
    [
      'values that look like syntax',
      [
        {
          field: 'user.name',
          operator: 'is',
          values: ['(a) AND (b)', 'c" OR d', 'C:\\x'],
        },
        { field: 'file.path', operator: 'contains', values: ['a) OR (b "c'] },
      ],
      'all',
    ],
  ];

  it.each(cases)('reads back %s', (_name, conditions, match) => {
    expect(parseQuery(buildQuery(conditions, match))).toEqual({
      match,
      conditions,
    });
  });

  it.each([
    'wazuh.rule.level:>3',
    '*',
    'a:"1" AND b:"2" OR c:"3"',
    '(a:"1" OR b:"2") AND (c:"3")',
    'NOT (a:*b*)',
    '_exists_:a',
    '',
  ])('does not guess what %s means', query => {
    expect(parseQuery(query)).toBeNull();
  });
});

describe('parseMonitorConditions', () => {
  const queries = [
    { name: 'a', query: 'wazuh.rule.title:"SSH login"' },
    { name: 'b', query: 'NOT (wazuh.rule.level:"low")' },
  ];

  it('reads the monitors of the visual editor of Alerting', () => {
    expect(
      parseMonitorConditions(queries, 'query[name=a] && query[name=b]'),
    ).toEqual({
      match: 'all',
      conditions: [
        { field: 'wazuh.rule.title', operator: 'is', values: ['SSH login'] },
        { field: 'wazuh.rule.level', operator: 'is_not', values: ['low'] },
      ],
    });
  });

  it.each([
    ['a trigger that ignores a query', 'query[name=a]'],
    ['a trigger that mixes operators', 'query[name=a] && query[name=b] || x'],
    ['a trigger by tag', 'query[tag=a] && query[name=b]'],
    ['a negated query', '!query[name=a] && query[name=b]'],
  ])('leaves out %s', (_name, source) => {
    expect(parseMonitorConditions(queries, source)).toBeNull();
  });
});
