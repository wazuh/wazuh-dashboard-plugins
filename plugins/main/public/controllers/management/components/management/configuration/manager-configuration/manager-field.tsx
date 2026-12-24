import React from 'react';
import { i18n } from '@osd/i18n';
import {
  EuiButtonEmpty,
  EuiButtonIcon,
  EuiCheckboxGroup,
  EuiFieldText,
  EuiFormErrorText,
  EuiFormHelpText,
  EuiIconTip,
  EuiSelect,
  EuiSwitch,
  EuiToolTip,
} from '@elastic/eui';
import { toOptionValue } from '../utils/manager-schema';
import type { YamlValue } from '../utils/yaml-document';
import type { ManagerField as Field } from './use-manager-configuration';

interface ManagerFieldProps {
  label: string;
  field: Field;
  /** The switch is on when the option is `false`. */
  isInverted?: boolean;
  isDisabled: boolean;
  onChange: (value: YamlValue) => void;
  onReset: () => void;
}

const enabledLabel = () =>
  i18n.translate('wazuh.configuration.managerField.enabled', {
    defaultMessage: 'Enabled',
  });

const disabledLabel = () =>
  i18n.translate('wazuh.configuration.managerField.disabled', {
    defaultMessage: 'Disabled',
  });

/** The value as the control shows it. */
const formatValue = (value: YamlValue, isInverted: boolean) => {
  if (typeof value === 'boolean') {
    return value === isInverted ? disabledLabel() : enabledLabel();
  }
  return Array.isArray(value) ? value.join(', ') : String(value ?? '');
};

const ListControl = ({
  id,
  label,
  field,
  isDisabled,
  onChange,
}: Pick<ManagerFieldProps, 'label' | 'field' | 'isDisabled' | 'onChange'> & {
  id: string;
}) => {
  const items = Array.isArray(field.value) ? field.value.map(String) : [];
  // Without items the option is not in the file, and its default applies.
  const update = (next: string[]) => onChange(next.length ? next : undefined);

  return (
    <div role='group' aria-labelledby={`${id}-label`}>
      {items.map((item, index) => {
        const error = field.errors?.items[index];
        const position = index + 1;
        return (
          // The items have no identity of their own: the position is the key.
          <div key={index} className='wzManagerField__item'>
            <div className='wzManagerField__itemInput'>
              <EuiFieldText
                fullWidth
                value={item}
                disabled={isDisabled}
                isInvalid={Boolean(error)}
                aria-label={i18n.translate(
                  'wazuh.configuration.managerField.itemLabel',
                  {
                    defaultMessage: '{label}, item {position}',
                    values: { label, position },
                  },
                )}
                onChange={event =>
                  update(
                    items.map((current, at) =>
                      at === index ? event.target.value : current,
                    ),
                  )
                }
              />
              {error && <EuiFormErrorText>{error}</EuiFormErrorText>}
            </div>
            <EuiButtonIcon
              iconType='trash'
              color='danger'
              isDisabled={isDisabled}
              aria-label={i18n.translate(
                'wazuh.configuration.managerField.removeItem',
                {
                  defaultMessage: 'Remove item {position} of {label}',
                  values: { label, position },
                },
              )}
              onClick={() => update(items.filter((_item, at) => at !== index))}
            />
          </div>
        );
      })}
      <EuiButtonEmpty
        size='xs'
        flush='left'
        iconType='plusInCircle'
        isDisabled={isDisabled}
        onClick={() => update([...items, ''])}
      >
        {i18n.translate('wazuh.configuration.managerField.addItem', {
          defaultMessage: 'Add value',
        })}
      </EuiButtonEmpty>
    </div>
  );
};

const FieldControl = ({
  id,
  label,
  field,
  isInverted = false,
  isDisabled,
  onChange,
}: Omit<ManagerFieldProps, 'onReset'> & { id: string }) => {
  const { option, value, defaultValue, savedValue, errors } = field;
  const isInvalid = Boolean(errors);
  const effectiveValue = value ?? defaultValue;

  switch (option.control) {
    case 'switch': {
      // A value that is not a boolean is shown as off, with its error.
      const isOn =
        typeof effectiveValue === 'boolean' && effectiveValue !== isInverted;
      return (
        <div className='wzManagerField__switch'>
          <EuiSwitch
            id={id}
            showLabel={false}
            label={label}
            checked={isOn}
            disabled={isDisabled}
            onChange={event => onChange(event.target.checked !== isInverted)}
          />
          <span aria-hidden>{isOn ? enabledLabel() : disabledLabel()}</span>
        </div>
      );
    }
    case 'select': {
      const isChoice = option.choices.includes(String(effectiveValue));
      return (
        <EuiSelect
          id={id}
          fullWidth
          disabled={isDisabled}
          isInvalid={isInvalid}
          hasNoInitialSelection={!isChoice}
          options={option.choices.map(choice => ({
            value: choice,
            text: choice,
          }))}
          value={isChoice ? String(effectiveValue) : undefined}
          onChange={event => onChange(event.target.value)}
        />
      );
    }
    case 'checkboxes': {
      const selected = Array.isArray(effectiveValue) ? effectiveValue : [];
      return (
        <EuiCheckboxGroup
          className='wzManagerField__checkboxes'
          aria-labelledby={`${id}-label`}
          role='group'
          disabled={isDisabled}
          options={option.choices.map(choice => ({
            id: `${id}-${choice}`,
            label: choice,
          }))}
          idToSelectedMap={Object.fromEntries(
            selected.map(choice => [`${id}-${choice}`, true]),
          )}
          onChange={changedId => {
            const changed = changedId.slice(id.length + 1);
            // The order of the ones that were selected is kept.
            onChange(
              selected.includes(changed)
                ? selected.filter(choice => choice !== changed)
                : [...selected, changed],
            );
          }}
        />
      );
    }
    case 'list':
      return (
        <ListControl
          id={id}
          label={label}
          field={field}
          isDisabled={isDisabled}
          onChange={onChange}
        />
      );
    default:
      return (
        <EuiFieldText
          id={id}
          fullWidth
          inputMode={option.control === 'number' ? 'numeric' : undefined}
          placeholder={formatValue(defaultValue, false)}
          value={formatValue(value, false)}
          disabled={isDisabled}
          isInvalid={isInvalid}
          aria-describedby={`${id}-help`}
          onChange={event =>
            onChange(toOptionValue(option, event.target.value, savedValue))
          }
        />
      );
  }
};

/** What applies when the option is not in the file. */
const getDefaultText = (
  { value, defaultValue }: Field,
  isInverted: boolean,
) => {
  if (value !== undefined) {
    return undefined;
  }
  const defaultText = formatValue(defaultValue, isInverted);
  return defaultText
    ? i18n.translate('wazuh.configuration.managerField.default', {
        defaultMessage: 'Not set in the file. Default: {defaultText}',
        values: { defaultText },
      })
    : i18n.translate('wazuh.configuration.managerField.notSet', {
        defaultMessage: 'Not set in the file',
      });
};

const getResetText = ({ savedValue }: Field, isInverted: boolean) => {
  const savedText = formatValue(savedValue, isInverted);
  return savedText
    ? i18n.translate('wazuh.configuration.managerField.resetTo', {
        defaultMessage: 'Reset to the last saved value: {savedText}',
        values: { savedText },
      })
    : i18n.translate('wazuh.configuration.managerField.resetToNotSet', {
        defaultMessage: 'Reset to the last saved value: not set',
      });
};

/** One option of the manager configuration: label, control and what it does. */
export const ManagerField = ({
  label,
  field,
  isInverted = false,
  isDisabled,
  onChange,
  onReset,
}: ManagerFieldProps) => {
  const { option, isChanged, errors } = field;
  const id = `manager-${option.name.replaceAll('.', '-')}`;
  const hasOneControl = !['list', 'checkboxes'].includes(option.control);
  const defaultText = getDefaultText(field, isInverted);

  return (
    <div
      className={`wzManagerField${isChanged ? ' wzManagerField--changed' : ''}`}
      data-test-subj={`managerField-${option.name}`}
    >
      <div className='wzManagerField__label'>
        {hasOneControl ? (
          <label id={`${id}-label`} htmlFor={id}>
            {label}
          </label>
        ) : (
          <span id={`${id}-label`}>{label}</span>
        )}
      </div>
      <div className='wzManagerField__control'>
        <FieldControl
          id={id}
          label={label}
          field={field}
          isInverted={isInverted}
          isDisabled={isDisabled}
          onChange={onChange}
        />
        <div id={`${id}-help`}>
          {errors?.message && (
            <EuiFormErrorText>{errors.message}</EuiFormErrorText>
          )}
          {defaultText && <EuiFormHelpText>{defaultText}</EuiFormHelpText>}
        </div>
      </div>
      <div className='wzManagerField__actions'>
        {option.description && (
          <EuiIconTip
            type='iInCircle'
            color='primary'
            size='m'
            position='right'
            title={option.name}
            content={option.description}
            aria-label={i18n.translate(
              'wazuh.configuration.managerField.descriptionLabel',
              {
                defaultMessage: 'Description of {label}',
                values: { label },
              },
            )}
          />
        )}
        {isChanged && !isDisabled && (
          <EuiToolTip content={getResetText(field, isInverted)}>
            <EuiButtonIcon
              iconType='editorUndo'
              aria-label={i18n.translate(
                'wazuh.configuration.managerField.resetLabel',
                {
                  defaultMessage: 'Reset {label}',
                  values: { label },
                },
              )}
              onClick={onReset}
            />
          </EuiToolTip>
        )}
      </div>
    </div>
  );
};
