import React, { useMemo } from 'react';
import {
  EuiButtonIcon,
  EuiComboBox,
  EuiFieldText,
  EuiFlexGroup,
  EuiFlexItem,
  EuiSelect,
  EuiTextColor,
} from '@elastic/eui';
import { i18n } from '@osd/i18n';
import {
  COMMON_FIELDS,
  FIELD_RULE_ID,
  FIELD_SEVERITY,
  SEVERITIES,
} from '../constants';
import { useRequest } from '../hooks/use-request';
import { fetchFieldValues } from '../services/automations-api';
import type {
  Condition,
  ConditionOperator,
  FindingField,
  RuleOption,
} from '../types';
import { getFieldLabel, OPERATOR_LABELS } from '../utils/labels';

interface ConditionRowProps {
  position: number;
  condition: Condition;
  fieldType?: string;
  otherFields: FindingField[];
  categories: string[];
  rules: RuleOption[];
  loadingRules: boolean;
  isInvalid: boolean;
  onChange: (condition: Condition) => void;
  onRemove?: () => void;
}

const toFieldOption = ({ name }: FindingField) => ({
  label: getFieldLabel(name),
  value: name,
});

const getOperators = (field: string, type?: string): ConditionOperator[] =>
  // A wildcard only works on text, and says nothing on an id or a fixed list.
  type === 'string' && ![FIELD_RULE_ID, FIELD_SEVERITY].includes(field)
    ? ['is', 'is_not', 'contains']
    : ['is', 'is_not'];

/** Option of a list, with secondary text beside its label. */
interface DetailOption {
  label: string;
  value?: string;
  key?: string;
  detail?: string;
}

const renderWithDetail = (
  { label, detail }: DetailOption,
  _searchValue: string,
  className: string,
) => (
  <span className={className} title={label}>
    {label}
    {detail ? (
      <EuiTextColor color='subdued'>
        <small>{` ${detail}`}</small>
      </EuiTextColor>
    ) : null}
  </span>
);

export const ConditionRow = ({
  position,
  condition,
  fieldType,
  otherFields,
  categories,
  rules,
  loadingRules,
  isInvalid,
  onChange,
  onRemove,
}: ConditionRowProps) => {
  const { field, operator, values } = condition;
  const hasFixedValues = field === FIELD_RULE_ID || field === FIELD_SEVERITY;

  const suggestions = useRequest(
    () =>
      field && !hasFixedValues
        ? fetchFieldValues(field, categories)
        : Promise.resolve([]),
    [field, categories.join()],
  );

  const fieldOptions = useMemo(
    () => [
      {
        label: i18n.translate(
          'wazuh.responseAutomations.conditionRow.commonFields',
          { defaultMessage: 'Common' },
        ),
        options: COMMON_FIELDS.map(toFieldOption),
      },
      {
        label: i18n.translate(
          'wazuh.responseAutomations.conditionRow.allFields',
          { defaultMessage: 'All fields' },
        ),
        options: otherFields.map(toFieldOption),
      },
    ],
    [otherFields],
  );

  const valueOptions = useMemo((): DetailOption[] => {
    if (field === FIELD_RULE_ID) {
      return rules.map(({ id, title, level, source }) => ({
        label: title,
        value: id,
        key: id,
        detail: [level, source].filter(Boolean).join(' · '),
      }));
    }
    const known =
      field === FIELD_SEVERITY ? SEVERITIES : suggestions.data ?? [];
    return known.map(value => ({ label: value, value, key: value }));
  }, [field, rules, suggestions.data]);

  const selectedValues = values.map(
    value =>
      valueOptions.find(option => option.value === value) ?? {
        label: value,
        value,
        key: value,
      },
  );

  const setField = (name: string) => {
    if (name !== field) {
      onChange({ field: name, operator: 'is', values: [] });
    }
  };
  const setOperator = (next: ConditionOperator) =>
    onChange({
      ...condition,
      operator: next,
      values: next === 'contains' ? values.slice(0, 1) : values,
    });
  const addValue = (value: string) => {
    const text = value.trim();
    if (text && !values.includes(text)) {
      onChange({ ...condition, values: [...values, text] });
    }
  };

  const valueLabel = i18n.translate(
    'wazuh.responseAutomations.conditionRow.value',
    {
      defaultMessage: 'Value of condition {position}',
      values: { position },
    },
  );

  return (
    <EuiFlexGroup
      gutterSize='s'
      alignItems='flexStart'
      data-test-subj={`responseAutomationsCondition-${position}`}
    >
      <EuiFlexItem grow={3}>
        <EuiComboBox
          fullWidth
          compressed
          isClearable={false}
          singleSelection={{ asPlainText: true }}
          aria-label={i18n.translate(
            'wazuh.responseAutomations.conditionRow.field',
            {
              defaultMessage: 'Field of condition {position}',
              values: { position },
            },
          )}
          options={fieldOptions}
          selectedOptions={
            field ? [toFieldOption({ name: field, type: '' })] : []
          }
          onChange={([option]) => option?.value && setField(option.value)}
          renderOption={(option, searchValue, className) =>
            renderWithDetail(
              {
                label: option.label,
                detail:
                  option.label === option.value ? undefined : option.value,
              },
              searchValue,
              className,
            )
          }
          data-test-subj='responseAutomationsConditionField'
        />
      </EuiFlexItem>
      <EuiFlexItem grow={false} style={{ width: 108 }}>
        <EuiSelect
          compressed
          aria-label={i18n.translate(
            'wazuh.responseAutomations.conditionRow.operator',
            {
              defaultMessage: 'Operator of condition {position}',
              values: { position },
            },
          )}
          options={getOperators(field, fieldType).map(value => ({
            value,
            text: OPERATOR_LABELS[value],
          }))}
          value={operator}
          onChange={event =>
            setOperator(event.target.value as ConditionOperator)
          }
          data-test-subj='responseAutomationsConditionOperator'
        />
      </EuiFlexItem>
      <EuiFlexItem grow={5}>
        {operator === 'contains' ? (
          <EuiFieldText
            fullWidth
            compressed
            aria-label={valueLabel}
            placeholder={i18n.translate(
              'wazuh.responseAutomations.conditionRow.containsPlaceholder',
              {
                defaultMessage:
                  'Text to find, with the same upper and lower case',
              },
            )}
            isInvalid={isInvalid}
            value={values[0] ?? ''}
            onChange={event =>
              onChange({
                ...condition,
                values: event.target.value ? [event.target.value] : [],
              })
            }
            data-test-subj='responseAutomationsConditionValue'
          />
        ) : (
          <EuiComboBox
            // The options of another field must not linger in the open list.
            key={field}
            fullWidth
            compressed
            aria-label={valueLabel}
            placeholder={
              field === FIELD_RULE_ID
                ? i18n.translate(
                    'wazuh.responseAutomations.conditionRow.rulePlaceholder',
                    { defaultMessage: 'Search the detection rules' },
                  )
                : i18n.translate(
                    'wazuh.responseAutomations.conditionRow.valuePlaceholder',
                    { defaultMessage: 'Select or enter one or more values' },
                  )
            }
            isDisabled={!field}
            isInvalid={isInvalid}
            isLoading={
              field === FIELD_RULE_ID ? loadingRules : suggestions.loading
            }
            options={valueOptions}
            selectedOptions={selectedValues}
            onChange={options =>
              onChange({
                ...condition,
                values: options.map(option => option.value as string),
              })
            }
            onCreateOption={hasFixedValues ? undefined : addValue}
            renderOption={renderWithDetail}
            data-test-subj='responseAutomationsConditionValue'
          />
        )}
      </EuiFlexItem>
      <EuiFlexItem grow={false} style={{ width: 24 }}>
        {onRemove ? (
          <EuiButtonIcon
            iconType='trash'
            color='danger'
            aria-label={i18n.translate(
              'wazuh.responseAutomations.conditionRow.remove',
              {
                defaultMessage: 'Remove condition {position}',
                values: { position },
              },
            )}
            onClick={onRemove}
            style={{ marginTop: 4 }}
          />
        ) : null}
      </EuiFlexItem>
    </EuiFlexGroup>
  );
};
