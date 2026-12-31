import { i18n } from '@osd/i18n';
import { MAX_INTERVAL_SECONDS } from '../constants';
import type { AutomationForm, Condition } from '../types';
import { isCompleteCondition } from './conditions';

export type FormErrors = Partial<
  Record<
    | 'name'
    | 'conditions'
    | 'executable'
    | 'existingResponseId'
    | 'timeoutSeconds'
    | 'agentId'
    | 'intervalSeconds',
    string
  >
>;

const IP_OR_RANGE = /^[\da-f.:]+(\/\d{1,3})?$/i;

/** Why a value does not fit its field, which the indexer would reject. */
export const getValueError = (
  { values }: Condition,
  fieldType: string | undefined,
): string | undefined => {
  if (fieldType === 'ip' && !values.every(value => IP_OR_RANGE.test(value))) {
    return i18n.translate('wazuh.responseAutomations.form.errors.ip', {
      defaultMessage: 'Enter an IP address or a range, such as 10.0.0.0/8.',
    });
  }
  if (
    fieldType === 'number' &&
    values.some(value => value.trim() === '' || Number.isNaN(Number(value)))
  ) {
    return i18n.translate('wazuh.responseAutomations.form.errors.number', {
      defaultMessage: 'Enter a number.',
    });
  }
  return undefined;
};

const getConditionsError = (
  { conditions, match }: AutomationForm,
  getFieldType: (field: string) => string | undefined,
): string | undefined => {
  if (!conditions.length || !conditions.every(isCompleteCondition)) {
    return i18n.translate('wazuh.responseAutomations.form.errors.conditions', {
      defaultMessage:
        'Complete every condition, or remove the ones you do not need.',
    });
  }
  const negated = conditions.filter(({ operator }) => operator === 'is_not');
  if (negated.length === conditions.length) {
    return i18n.translate('wazuh.responseAutomations.form.errors.onlyNegated', {
      defaultMessage:
        'Add a condition that says what to match. With only "is not", the response would run on almost every finding.',
    });
  }
  if (negated.length && match === 'any') {
    return i18n.translate('wazuh.responseAutomations.form.errors.negatedAny', {
      defaultMessage:
        'Use "is not" only when a finding must match all the conditions. With "any", the response would run on almost every finding.',
    });
  }
  return conditions
    .map(condition => getValueError(condition, getFieldType(condition.field)))
    .find(Boolean);
};

export const validateForm = (
  form: AutomationForm,
  {
    takenNames = [],
    getFieldType = () => undefined,
  }: {
    takenNames?: string[];
    getFieldType?: (field: string) => string | undefined;
  } = {},
): FormErrors => {
  const errors: FormErrors = {};
  const name = form.name.trim();
  if (!name) {
    errors.name = i18n.translate('wazuh.responseAutomations.form.errors.name', {
      defaultMessage: 'Enter a name.',
    });
  } else if (takenNames.includes(name)) {
    errors.name = i18n.translate(
      'wazuh.responseAutomations.form.errors.nameTaken',
      {
        defaultMessage:
          'This name is already in use. The execution records are found by name, so it has to be unique.',
      },
    );
  }

  const conditions = getConditionsError(form, getFieldType);
  if (conditions) {
    errors.conditions = conditions;
  }

  if (
    !Number.isInteger(form.intervalSeconds) ||
    form.intervalSeconds < 1 ||
    form.intervalSeconds > MAX_INTERVAL_SECONDS
  ) {
    errors.intervalSeconds = i18n.translate(
      'wazuh.responseAutomations.form.errors.interval',
      {
        defaultMessage: 'Enter between 1 and {max} seconds.',
        values: { max: MAX_INTERVAL_SECONDS },
      },
    );
  }

  if (form.responseSource === 'existing') {
    if (!form.existingResponseId) {
      errors.existingResponseId = i18n.translate(
        'wazuh.responseAutomations.form.errors.existingResponse',
        { defaultMessage: 'Select an active response.' },
      );
    }
    return errors;
  }

  if (!form.executable.trim()) {
    errors.executable = i18n.translate(
      'wazuh.responseAutomations.form.errors.executable',
      { defaultMessage: 'Select or enter an executable.' },
    );
  }
  if (
    form.revert &&
    (!Number.isInteger(form.timeoutSeconds) || form.timeoutSeconds < 1)
  ) {
    errors.timeoutSeconds = i18n.translate(
      'wazuh.responseAutomations.form.errors.timeout',
      { defaultMessage: 'Enter a time longer than 0.' },
    );
  }
  if (form.location === 'defined-agent' && !/^\d+$/.test(form.agentId.trim())) {
    errors.agentId = i18n.translate(
      'wazuh.responseAutomations.form.errors.agent',
      { defaultMessage: 'Select an agent, or enter its numeric ID.' },
    );
  }
  return errors;
};
