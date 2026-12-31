import React from 'react';
import {
  EuiAccordion,
  EuiButtonEmpty,
  EuiButtonGroup,
  EuiComboBox,
  EuiFieldNumber,
  EuiFormRow,
  EuiSpacer,
  EuiText,
} from '@elastic/eui';
import { i18n } from '@osd/i18n';
import { MAX_INTERVAL_SECONDS } from '../constants';
import type {
  AutomationForm,
  Condition,
  ConditionMatch,
  FindingField,
  RuleOption,
} from '../types';
import { isCompleteCondition } from '../utils/conditions';
import { getCategoryLabel } from '../utils/labels';
import { getValueError, type FormErrors } from '../utils/validation';
import { ConditionRow } from './condition-row';

interface ConditionsStepProps {
  form: AutomationForm;
  errors: FormErrors;
  onChange: (changes: Partial<AutomationForm>) => void;
  availableCategories: string[];
  otherFields: FindingField[];
  getFieldType: (field: string) => string | undefined;
  rules: RuleOption[];
  loadingRules: boolean;
}

const MATCH_OPTIONS: { id: ConditionMatch; label: string }[] = [
  {
    id: 'all',
    label: i18n.translate('wazuh.responseAutomations.conditionsStep.all', {
      defaultMessage: 'All conditions',
    }),
  },
  {
    id: 'any',
    label: i18n.translate('wazuh.responseAutomations.conditionsStep.any', {
      defaultMessage: 'Any condition',
    }),
  },
];

const toCategoryOption = (value: string) => ({
  label: getCategoryLabel(value),
  value,
});

export const ConditionsStep = ({
  form,
  errors,
  onChange,
  availableCategories,
  otherFields,
  getFieldType,
  rules,
  loadingRules,
}: ConditionsStepProps) => {
  const { conditions, match, categories, intervalSeconds } = form;
  const setCondition = (index: number, condition: Condition) =>
    onChange({
      conditions: conditions.map((item, i) => (i === index ? condition : item)),
    });

  return (
    <>
      {conditions.length > 1 ? (
        <>
          <EuiButtonGroup
            legend={i18n.translate(
              'wazuh.responseAutomations.conditionsStep.matchLegend',
              { defaultMessage: 'Conditions that a finding must match' },
            )}
            options={MATCH_OPTIONS}
            idSelected={match}
            onChange={id => onChange({ match: id as ConditionMatch })}
            buttonSize='compressed'
            data-test-subj='responseAutomationsMatch'
          />
          <EuiSpacer size='s' />
        </>
      ) : null}
      <EuiFormRow
        fullWidth
        isInvalid={Boolean(errors.conditions)}
        error={errors.conditions}
      >
        <div>
          {conditions.map((condition, index) => (
            <React.Fragment key={index}>
              {index > 0 ? <EuiSpacer size='s' /> : null}
              <ConditionRow
                position={index + 1}
                condition={condition}
                fieldType={getFieldType(condition.field)}
                otherFields={otherFields}
                categories={
                  categories.length ? categories : availableCategories
                }
                rules={rules}
                loadingRules={loadingRules}
                isInvalid={
                  Boolean(errors.conditions) &&
                  (!isCompleteCondition(condition) ||
                    Boolean(
                      getValueError(condition, getFieldType(condition.field)),
                    ))
                }
                onChange={next => setCondition(index, next)}
                onRemove={
                  conditions.length > 1
                    ? () =>
                        onChange({
                          conditions: conditions.filter((_, i) => i !== index),
                        })
                    : undefined
                }
              />
            </React.Fragment>
          ))}
        </div>
      </EuiFormRow>
      <EuiSpacer size='s' />
      <EuiButtonEmpty
        size='xs'
        iconType='plusInCircle'
        flush='left'
        onClick={() =>
          onChange({
            conditions: [
              ...conditions,
              { field: '', operator: 'is', values: [] },
            ],
          })
        }
        data-test-subj='responseAutomationsAddCondition'
      >
        {i18n.translate('wazuh.responseAutomations.conditionsStep.add', {
          defaultMessage: 'Add condition',
        })}
      </EuiButtonEmpty>
      <EuiSpacer size='s' />
      <EuiAccordion
        id='responseAutomationsScope'
        buttonContent={
          <EuiText size='s'>
            {i18n.translate('wazuh.responseAutomations.conditionsStep.scope', {
              defaultMessage: 'Findings to watch and how often',
            })}
          </EuiText>
        }
        paddingSize='s'
        initialIsOpen={categories.length > 0}
        forceState={errors.intervalSeconds ? 'open' : undefined}
      >
        <EuiFormRow
          fullWidth
          label={i18n.translate(
            'wazuh.responseAutomations.conditionsStep.categories',
            { defaultMessage: 'Findings categories' },
          )}
          helpText={i18n.translate(
            'wazuh.responseAutomations.conditionsStep.categoriesHelp',
            {
              defaultMessage:
                'All of them, unless you select some. Selecting less makes each check lighter.',
            },
          )}
        >
          <EuiComboBox
            fullWidth
            compressed
            placeholder={i18n.translate(
              'wazuh.responseAutomations.conditionsStep.categoriesPlaceholder',
              { defaultMessage: 'All categories' },
            )}
            options={availableCategories.map(toCategoryOption)}
            selectedOptions={categories.map(toCategoryOption)}
            onChange={options =>
              onChange({
                categories: options.map(option => option.value as string),
              })
            }
            data-test-subj='responseAutomationsCategories'
          />
        </EuiFormRow>
        <EuiFormRow
          label={i18n.translate(
            'wazuh.responseAutomations.conditionsStep.interval',
            { defaultMessage: 'Check for new findings every' },
          )}
          isInvalid={Boolean(errors.intervalSeconds)}
          error={errors.intervalSeconds}
          helpText={i18n.translate(
            'wazuh.responseAutomations.conditionsStep.intervalHelp',
            {
              defaultMessage: 'Up to {max} seconds.',
              values: { max: MAX_INTERVAL_SECONDS },
            },
          )}
        >
          <EuiFieldNumber
            compressed
            min={1}
            max={MAX_INTERVAL_SECONDS}
            append={i18n.translate(
              'wazuh.responseAutomations.conditionsStep.intervalUnit',
              { defaultMessage: 'seconds' },
            )}
            isInvalid={Boolean(errors.intervalSeconds)}
            value={intervalSeconds || ''}
            onChange={event =>
              onChange({ intervalSeconds: Number(event.target.value) })
            }
            data-test-subj='responseAutomationsInterval'
          />
        </EuiFormRow>
      </EuiAccordion>
    </>
  );
};
