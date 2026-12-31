import { createEmptyForm } from './automation';
import { validateForm } from './validation';
import type { AutomationForm, Condition } from '../types';

const RULE: Condition = {
  field: 'wazuh.rule.id',
  operator: 'is',
  values: ['r1'],
};
const NOT_LOW: Condition = {
  field: 'wazuh.rule.level',
  operator: 'is_not',
  values: ['low'],
};
const valid: AutomationForm = {
  ...createEmptyForm(),
  name: 'Block',
  conditions: [RULE],
  executable: 'block-ip',
};
const errorsOf = (changes: Partial<AutomationForm>, options = {}) =>
  Object.keys(validateForm({ ...valid, ...changes }, options));

describe('validateForm', () => {
  it('accepts a complete form', () => {
    expect(errorsOf({})).toEqual([]);
    expect(errorsOf({ conditions: [RULE, NOT_LOW] })).toEqual([]);
  });

  it('asks for what an empty form lacks', () => {
    expect(Object.keys(validateForm(createEmptyForm()))).toEqual([
      'name',
      'conditions',
      'executable',
    ]);
  });

  it('rejects the conditions that would match almost every finding', () => {
    expect(errorsOf({ conditions: [NOT_LOW] })).toEqual(['conditions']);
    expect(errorsOf({ conditions: [RULE, NOT_LOW], match: 'any' })).toEqual([
      'conditions',
    ]);
  });

  it('rejects a value that does not fit the field', () => {
    const getFieldType = () => 'ip';
    const withIp = (value: string) => ({
      conditions: [{ ...RULE, field: 'source.ip', values: [value] }],
    });
    expect(errorsOf(withIp('nope'), { getFieldType })).toEqual(['conditions']);
    expect(errorsOf(withIp('10.0.0.0/8'), { getFieldType })).toEqual([]);
  });

  it('rejects a name in use', () => {
    expect(errorsOf({}, { takenNames: ['Block'] })).toEqual(['name']);
  });

  it('checks the settings only when they apply', () => {
    expect(errorsOf({ timeoutSeconds: 0 })).toEqual([]);
    expect(errorsOf({ timeoutSeconds: 0, revert: true })).toEqual([
      'timeoutSeconds',
    ]);
    expect(errorsOf({ location: 'defined-agent' })).toEqual(['agentId']);
    expect(errorsOf({ responseSource: 'existing', executable: '' })).toEqual([
      'existingResponseId',
    ]);
    expect(errorsOf({ intervalSeconds: 61 })).toEqual(['intervalSeconds']);
  });
});
