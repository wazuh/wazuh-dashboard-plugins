import React from 'react';
import { i18n } from '@osd/i18n';
import { FormattedMessage } from '@osd/i18n/react';
import { FIELD_RULE_ID } from '../constants';
import type { Condition, ConditionMatch, RuleOption } from '../types';
import { isCompleteCondition } from '../utils/conditions';
import { getFieldLabel, OPERATOR_LABELS } from '../utils/labels';

interface ConditionsTextProps {
  conditions: Condition[];
  match: ConditionMatch;
  rules: RuleOption[];
}

const getValueLabel = (field: string, value: string, rules: RuleOption[]) =>
  field === FIELD_RULE_ID
    ? rules.find(({ id }) => id === value)?.title ?? value
    : value;

const ConditionText = ({
  condition: { field, operator, values },
  rules,
}: {
  condition: Condition;
  rules: RuleOption[];
}) => {
  const labels = values.map(value => getValueLabel(field, value, rules));
  return (
    <FormattedMessage
      id='wazuh.responseAutomations.conditionsText.condition'
      defaultMessage='{field} {operator} {values}'
      values={{
        field: getFieldLabel(field),
        operator: OPERATOR_LABELS[operator],
        values: (
          <strong>
            {labels.length > 1
              ? i18n.translate(
                  'wazuh.responseAutomations.conditionsText.values',
                  {
                    defaultMessage: '{first} or {last}',
                    values: {
                      first: labels.slice(0, -1).join(', '),
                      last: labels[labels.length - 1],
                    },
                  },
                )
              : labels[0]}
          </strong>
        ),
      }}
    />
  );
};

/** The conditions in words, one per line. */
export const ConditionsText = ({
  conditions,
  match,
  rules,
}: ConditionsTextProps) => (
  <>
    {conditions.filter(isCompleteCondition).map((condition, index) => (
      <div key={index} className='responseAutomations__conditionText'>
        {index === 0 ? (
          <ConditionText condition={condition} rules={rules} />
        ) : (
          <FormattedMessage
            id='wazuh.responseAutomations.conditionsText.next'
            defaultMessage='{match, select, any {or} other {and}} {condition}'
            values={{
              match,
              condition: <ConditionText condition={condition} rules={rules} />,
            }}
          />
        )}
      </div>
    ))}
  </>
);
