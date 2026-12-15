import { FIELD_POLICY_DEFAULTS } from './privacy';
import {
  FIELD_POLICY_FIELD_LABELS,
  FIELD_POLICY_GROUPS,
  describeFieldPolicyField,
} from '../../common/field-policy-labels';

/**
 * The Privacy settings tab shows every field policy row under a readable label and a group
 * (common/field-policy-labels.ts). A default added to `FIELD_POLICY_DEFAULTS` without a label
 * would land in "Other fields" as a bare id, which is the problem the labels exist to solve, so
 * this test fails until the new default gets one.
 */
describe('field policy labels', () => {
  it('labels every default field policy id', () => {
    const unlabelled = FIELD_POLICY_DEFAULTS.map(entry => entry.field).filter(
      field => describeFieldPolicyField(field).label === undefined,
    );
    expect(unlabelled).toEqual([]);
  });

  it('puts every labelled id in a known group other than "other"', () => {
    const groupIds = new Set(FIELD_POLICY_GROUPS.map(group => group.id));
    for (const [field, { group }] of Object.entries(
      FIELD_POLICY_FIELD_LABELS,
    )) {
      expect({ field, known: groupIds.has(group) }).toEqual({
        field,
        known: true,
      });
      expect({ field, group }).not.toEqual({ field, group: 'other' });
    }
  });

  it('gives no two fields the same label', () => {
    const seen = new Map<string, string>();
    const duplicates: string[] = [];
    for (const [field, { label }] of Object.entries(
      FIELD_POLICY_FIELD_LABELS,
    )) {
      const previous = seen.get(label);
      if (previous) {
        duplicates.push(`${previous} / ${field}: ${label}`);
      }
      seen.set(label, field);
    }
    expect(duplicates).toEqual([]);
  });

  it('labels no id that is not a default, so the list stays in step with the defaults', () => {
    const defaults = new Set(FIELD_POLICY_DEFAULTS.map(entry => entry.field));
    const stale = Object.keys(FIELD_POLICY_FIELD_LABELS).filter(
      field => !defaults.has(field),
    );
    expect(stale).toEqual([]);
  });

  it('sends an unknown id to "Other fields" without a label', () => {
    expect(describeFieldPolicyField('custom.field')).toEqual({
      group: 'other',
    });
    // Inherited object keys are not catalog entries.
    expect(describeFieldPolicyField('constructor')).toEqual({
      group: 'other',
    });
  });
});
