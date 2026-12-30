import React from 'react';
import classNames from 'classnames';
import { i18n } from '@osd/i18n';
import {
  EuiButtonEmpty,
  EuiButtonIcon,
  EuiCheckboxGroup,
  EuiDescribedFormGroup,
  EuiFieldText,
  EuiFormErrorText,
  EuiFormRow,
  EuiIconTip,
  EuiLink,
  EuiSelect,
  EuiSwitch,
} from '@elastic/eui';
import { toOptionValue } from '../utils/manager-schema';
import type { YamlValue } from '../utils/yaml-document';
import type { ManagerField as Field } from './use-manager-configuration';

interface ManagerFieldProps {
  label: string;
  field: Field;
  isDisabled: boolean;
  onChange: (value: YamlValue) => void;
  onReset: () => void;
}

const switchLabel = (isOn: boolean) =>
  isOn
    ? i18n.translate('wazuh.configuration.managerField.on', {
        defaultMessage: 'On',
      })
    : i18n.translate('wazuh.configuration.managerField.off', {
        defaultMessage: 'Off',
      });

/** The value as the control shows it. */
const formatValue = (value: YamlValue) => {
  if (typeof value === 'boolean') {
    return switchLabel(value);
  }
  return Array.isArray(value) ? value.join(', ') : String(value ?? '');
};

interface FieldControlProps extends Omit<ManagerFieldProps, 'onReset'> {
  id: string;
  /** The help and the error, given by the form row. */
  'aria-describedby'?: string;
}

const ListControl = ({
  label,
  field,
  isDisabled,
  onChange,
  'aria-describedby': describedBy,
}: Omit<FieldControlProps, 'id'>) => {
  const items = Array.isArray(field.value) ? field.value.map(String) : [];
  // Without items the option is not in the file, and its default applies.
  const update = (next: string[]) => onChange(next.length ? next : undefined);

  return (
    <div role='group' aria-label={label} aria-describedby={describedBy}>
      {items.map((item, index) => {
        const error = field.errors?.items[index];
        const position = index + 1;
        return (
          // The items have no identity of their own: the position is the key.
          <div key={index} className='wzManagerField__item'>
            <div className='wzManagerField__itemInput'>
              <EuiFieldText
                fullWidth
                compressed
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
  isDisabled,
  onChange,
  'aria-describedby': describedBy,
}: FieldControlProps) => {
  const { option, value, defaultValue, savedValue, errors } = field;
  const isInvalid = Boolean(errors);
  const effectiveValue = value ?? defaultValue;

  switch (option.control) {
    case 'switch': {
      // A value that is not a boolean is shown as off, with its error.
      const isOn = effectiveValue === true;
      return (
        <EuiSwitch
          id={id}
          compressed
          label={switchLabel(isOn)}
          aria-label={label}
          // By default its name is the visible label: "On".
          aria-labelledby={undefined}
          aria-describedby={describedBy}
          checked={isOn}
          disabled={isDisabled}
          onChange={event => onChange(event.target.checked)}
        />
      );
    }
    case 'select': {
      const isChoice = option.choices.includes(String(effectiveValue));
      return (
        <EuiSelect
          id={id}
          fullWidth
          compressed
          aria-label={label}
          aria-describedby={describedBy}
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
          compressed
          role='group'
          aria-label={label}
          aria-describedby={describedBy}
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
          label={label}
          field={field}
          isDisabled={isDisabled}
          onChange={onChange}
          aria-describedby={describedBy}
        />
      );
    default:
      return (
        <EuiFieldText
          id={id}
          fullWidth
          compressed
          aria-label={label}
          inputMode={option.control === 'number' ? 'numeric' : undefined}
          placeholder={formatValue(defaultValue)}
          value={formatValue(value)}
          disabled={isDisabled}
          isInvalid={isInvalid}
          aria-describedby={describedBy}
          onChange={event =>
            onChange(toOptionValue(option, event.target.value, savedValue))
          }
        />
      );
  }
};

/** What applies when the option is not in the file. */
const getDefaultText = ({ value, defaultValue }: Field) => {
  if (value !== undefined) {
    return undefined;
  }
  const defaultText = formatValue(defaultValue);
  return defaultText
    ? i18n.translate('wazuh.configuration.managerField.default', {
        defaultMessage: 'Not set in the file. Default: {defaultText}',
        values: { defaultText },
      })
    : i18n.translate('wazuh.configuration.managerField.notSet', {
        defaultMessage: 'Not set in the file',
      });
};

const getResetText = ({ savedValue }: Field) => {
  const savedText = formatValue(savedValue);
  return savedText
    ? i18n.translate('wazuh.configuration.managerField.resetTo', {
        defaultMessage: 'Reset to the last saved value: {savedText}',
        values: { savedText },
      })
    : i18n.translate('wazuh.configuration.managerField.resetToNotSet', {
        defaultMessage: 'Reset to the last saved value: not set',
      });
};

/** Tells the settings with changes apart, as the advanced settings do. */
const ChangeIcon = ({ isInvalid }: { isInvalid: boolean }) => {
  const text = isInvalid
    ? i18n.translate('wazuh.configuration.managerField.invalid', {
        defaultMessage: 'Invalid',
      })
    : i18n.translate('wazuh.configuration.managerField.unsaved', {
        defaultMessage: 'Unsaved',
      });
  return (
    <EuiIconTip
      anchorClassName='wzManagerField__changeIcon'
      type={isInvalid ? 'alert' : 'dot'}
      color={isInvalid ? 'danger' : 'warning'}
      aria-label={text}
      content={text}
    />
  );
};

/**
 * One option of the manager configuration, laid out as the advanced settings:
 * what it is on one side, and its name in the file and control on the other.
 */
export const ManagerField = ({
  label,
  field,
  isDisabled,
  onChange,
  onReset,
}: ManagerFieldProps) => {
  const { option, isChanged, errors } = field;
  const isInvalid = Boolean(errors);
  const id = `manager-${option.name.replaceAll('.', '-')}`;
  const helpText = [
    getDefaultText(field),
    isChanged && !isDisabled && (
      <EuiLink
        aria-label={i18n.translate(
          'wazuh.configuration.managerField.resetLabel',
          {
            defaultMessage: 'Reset {label}',
            values: { label },
          },
        )}
        onClick={onReset}
      >
        {getResetText(field)}
      </EuiLink>
    ),
  ].filter(Boolean);

  return (
    <EuiDescribedFormGroup
      fullWidth
      className={classNames('wzManagerField', {
        'wzManagerField--changed': isChanged,
        'wzManagerField--invalid': isChanged && isInvalid,
      })}
      title={
        <h3>
          <span className='wzManagerField__title'>{label}</span>
          {isChanged && <ChangeIcon isInvalid={isInvalid} />}
        </h3>
      }
      description={option.description}
      data-test-subj={`managerField-${option.name}`}
    >
      <EuiFormRow
        id={id}
        fullWidth
        label={option.name}
        // The other controls have a label of their own.
        hasChildLabel={['text', 'number', 'select'].includes(option.control)}
        isInvalid={isInvalid}
        error={errors?.message}
        helpText={helpText}
      >
        <FieldControl
          id={id}
          label={label}
          field={field}
          isDisabled={isDisabled}
          onChange={onChange}
        />
      </EuiFormRow>
    </EuiDescribedFormGroup>
  );
};
