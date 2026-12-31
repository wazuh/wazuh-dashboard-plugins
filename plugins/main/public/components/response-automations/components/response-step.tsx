import React, { useState } from 'react';
import {
  EuiAccordion,
  EuiButtonGroup,
  EuiCallOut,
  EuiCode,
  EuiComboBox,
  EuiFieldNumber,
  EuiFlexGroup,
  EuiFlexItem,
  EuiFormRow,
  EuiSelect,
  EuiSpacer,
  EuiSwitch,
  EuiText,
  EuiTextArea,
  EuiTextColor,
} from '@elastic/eui';
import { i18n } from '@osd/i18n';
import { FormattedMessage } from '@osd/i18n/react';
import { SHIPPED_EXECUTABLES } from '../constants';
import type {
  ActiveResponse,
  Automation,
  AutomationForm,
  ResponseSource,
} from '../types';
import { splitDuration, TIME_UNITS } from '../utils/labels';
import type { FormErrors } from '../utils/validation';

interface ResponseStepProps {
  form: AutomationForm;
  errors: FormErrors;
  onChange: (changes: Partial<AutomationForm>) => void;
  responses: ActiveResponse[];
  /** Automations, other than this one, that run the response being edited. */
  sharedWith: Automation[];
  isEditing: boolean;
}

const EXECUTABLE_DESCRIPTIONS: Record<string, string> = {
  'block-ip': i18n.translate('wazuh.responseAutomations.executables.blockIp', {
    defaultMessage: 'Blocks the source IP of the finding in the firewall',
  }),
  'disable-account': i18n.translate(
    'wazuh.responseAutomations.executables.disableAccount',
    { defaultMessage: 'Disables the user account of the finding' },
  ),
};

const EXECUTABLE_OPTIONS = Object.keys(SHIPPED_EXECUTABLES).map(label => ({
  label,
}));

const UNIT_LABELS: Record<(typeof TIME_UNITS)[number]['id'], string> = {
  seconds: i18n.translate('wazuh.responseAutomations.responseStep.seconds', {
    defaultMessage: 'seconds',
  }),
  minutes: i18n.translate('wazuh.responseAutomations.responseStep.minutes', {
    defaultMessage: 'minutes',
  }),
  hours: i18n.translate('wazuh.responseAutomations.responseStep.hours', {
    defaultMessage: 'hours',
  }),
};

const UndoAfter = ({
  seconds,
  error,
  onChange,
}: {
  seconds: number;
  error?: string;
  onChange: (seconds: number) => void;
}) => {
  // Kept apart from the value: 60 seconds must not turn into 1 minute while typing 600.
  const [unitSeconds, setUnitSeconds] = useState(
    () => splitDuration(seconds).unitSeconds,
  );
  const amount = seconds / unitSeconds;
  return (
    <EuiFormRow
      label={i18n.translate(
        'wazuh.responseAutomations.responseStep.undoAfter',
        {
          defaultMessage: 'Undo it after',
        },
      )}
      isInvalid={Boolean(error)}
      error={error}
    >
      <EuiFlexGroup gutterSize='s' responsive={false}>
        <EuiFlexItem>
          <EuiFieldNumber
            compressed
            min={1}
            isInvalid={Boolean(error)}
            value={Number.isFinite(amount) && amount > 0 ? amount : ''}
            onChange={event =>
              onChange(Math.round(Number(event.target.value) * unitSeconds))
            }
            data-test-subj='responseAutomationsTimeout'
          />
        </EuiFlexItem>
        <EuiFlexItem>
          <EuiSelect
            compressed
            aria-label={i18n.translate(
              'wazuh.responseAutomations.responseStep.unit',
              { defaultMessage: 'Time unit' },
            )}
            options={TIME_UNITS.map(unit => ({
              value: unit.seconds,
              text: UNIT_LABELS[unit.id],
            }))}
            value={unitSeconds}
            onChange={event => {
              const next = Number(event.target.value);
              setUnitSeconds(next);
              onChange(Math.round(amount * next));
            }}
            data-test-subj='responseAutomationsTimeoutUnit'
          />
        </EuiFlexItem>
      </EuiFlexGroup>
    </EuiFormRow>
  );
};

const OwnResponse = ({
  form,
  errors,
  onChange,
}: Pick<ResponseStepProps, 'form' | 'errors' | 'onChange'>) => {
  const isShipped = form.executable in SHIPPED_EXECUTABLES;
  const setExecutable = (executable: string) =>
    onChange({
      executable,
      // The shipped executables can be undone. Nothing is known about any other.
      revert: executable in SHIPPED_EXECUTABLES,
    });

  return (
    <>
      <EuiFormRow
        fullWidth
        label={i18n.translate(
          'wazuh.responseAutomations.responseStep.executable',
          {
            defaultMessage: 'Executable',
          },
        )}
        isInvalid={Boolean(errors.executable)}
        error={errors.executable}
        helpText={
          form.executable && !isShipped ? (
            <FormattedMessage
              id='wazuh.responseAutomations.responseStep.customHelp'
              defaultMessage='{executable} is not included in the agent. Copy it to the {folder} folder of every agent that will run it.'
              values={{
                executable: <EuiCode>{form.executable}</EuiCode>,
                folder: <EuiCode>active-response/bin</EuiCode>,
              }}
            />
          ) : (
            i18n.translate(
              'wazuh.responseAutomations.responseStep.executableHelp',
              {
                defaultMessage:
                  'Select one that the agent includes, or enter the name of your own script.',
              },
            )
          )
        }
      >
        <EuiComboBox
          fullWidth
          compressed
          isClearable={false}
          singleSelection={{ asPlainText: true }}
          placeholder={i18n.translate(
            'wazuh.responseAutomations.responseStep.executablePlaceholder',
            { defaultMessage: 'For example, block-ip' },
          )}
          isInvalid={Boolean(errors.executable)}
          options={EXECUTABLE_OPTIONS}
          selectedOptions={form.executable ? [{ label: form.executable }] : []}
          onChange={([option]) => setExecutable(option?.label ?? '')}
          onCreateOption={value => setExecutable(value.trim())}
          customOptionText={i18n.translate(
            'wazuh.responseAutomations.responseStep.useCustom',
            {
              defaultMessage: 'Use your own script: \\{searchValue\\}',
            },
          )}
          renderOption={({ label }, _searchValue, className) => (
            <span className={className}>
              {label}
              <EuiTextColor color='subdued'>
                <small>{` ${EXECUTABLE_DESCRIPTIONS[label] ?? ''}`}</small>
              </EuiTextColor>
            </span>
          )}
          data-test-subj='responseAutomationsExecutable'
        />
      </EuiFormRow>
      <EuiSpacer size='m' />
      <EuiSwitch
        compressed
        label={i18n.translate('wazuh.responseAutomations.responseStep.undo', {
          defaultMessage: 'Undo it automatically',
        })}
        checked={form.revert}
        onChange={event => onChange({ revert: event.target.checked })}
        data-test-subj='responseAutomationsRevert'
      />
      <EuiText size='xs' color='subdued'>
        {form.revert && !isShipped && form.executable
          ? i18n.translate(
              'wazuh.responseAutomations.responseStep.undoCustomHelp',
              {
                defaultMessage:
                  'The agent asks the script to undo its action. Your script has to support it.',
              },
            )
          : i18n.translate('wazuh.responseAutomations.responseStep.undoHelp', {
              defaultMessage:
                'Limits the effect of a false positive. Without it, the action stays until someone reverts it on the agent.',
            })}
      </EuiText>
      {form.revert ? (
        <>
          <EuiSpacer size='s' />
          <UndoAfter
            seconds={form.timeoutSeconds}
            error={errors.timeoutSeconds}
            onChange={timeoutSeconds => onChange({ timeoutSeconds })}
          />
        </>
      ) : null}
      <EuiSpacer size='s' />
      <EuiAccordion
        id='responseAutomationsArguments'
        buttonContent={
          <EuiText size='s'>
            {i18n.translate(
              'wazuh.responseAutomations.responseStep.arguments',
              { defaultMessage: 'Extra arguments' },
            )}
          </EuiText>
        }
        paddingSize='s'
        initialIsOpen={Boolean(form.extraArguments)}
      >
        <EuiFormRow
          fullWidth
          helpText={
            <FormattedMessage
              id='wazuh.responseAutomations.responseStep.argumentsHelp'
              defaultMessage='The script reads them from {field}, in the JSON message it gets on STDIN. They are not command-line arguments.'
              values={{
                field: <EuiCode>wazuh.active_response.extra_arguments</EuiCode>,
              }}
            />
          }
        >
          <EuiTextArea
            fullWidth
            compressed
            rows={2}
            aria-label={i18n.translate(
              'wazuh.responseAutomations.responseStep.argumentsLabel',
              { defaultMessage: 'Extra arguments for the executable' },
            )}
            value={form.extraArguments}
            onChange={event => onChange({ extraArguments: event.target.value })}
            data-test-subj='responseAutomationsExtraArguments'
          />
        </EuiFormRow>
      </EuiAccordion>
    </>
  );
};

const ExistingResponse = ({
  form,
  errors,
  onChange,
  responses,
}: Pick<ResponseStepProps, 'form' | 'errors' | 'onChange' | 'responses'>) => {
  const selected = responses.find(({ id }) => id === form.existingResponseId);
  return (
    <>
      <EuiFormRow
        fullWidth
        label={i18n.translate(
          'wazuh.responseAutomations.responseStep.existing',
          {
            defaultMessage: 'Active response',
          },
        )}
        isInvalid={Boolean(errors.existingResponseId)}
        error={errors.existingResponseId}
      >
        <EuiComboBox
          fullWidth
          compressed
          singleSelection={{ asPlainText: true }}
          placeholder={i18n.translate(
            'wazuh.responseAutomations.responseStep.existingPlaceholder',
            { defaultMessage: 'Select an active response' },
          )}
          isInvalid={Boolean(errors.existingResponseId)}
          options={responses.map(({ id, config }) => ({
            label: config.name,
            value: id,
            key: id,
          }))}
          selectedOptions={
            selected
              ? [{ label: selected.config.name, value: selected.id }]
              : []
          }
          onChange={([option]) =>
            onChange({ existingResponseId: (option?.value as string) ?? '' })
          }
          data-test-subj='responseAutomationsExistingResponse'
        />
      </EuiFormRow>
      {selected?.config.is_enabled === false ? (
        <>
          <EuiSpacer size='s' />
          <EuiCallOut
            size='s'
            color='warning'
            iconType='bellSlash'
            title={i18n.translate(
              'wazuh.responseAutomations.responseStep.muted',
              {
                defaultMessage:
                  'This response is muted. It will not run until you unmute it.',
              },
            )}
          />
        </>
      ) : null}
    </>
  );
};

export const ResponseStep = (props: ResponseStepProps) => {
  const { form, onChange, responses, sharedWith, isEditing } = props;
  const sources: { id: ResponseSource; label: string }[] = [
    {
      id: 'own',
      label: isEditing
        ? i18n.translate('wazuh.responseAutomations.responseStep.sourceEdit', {
            defaultMessage: 'Edit this response',
          })
        : i18n.translate('wazuh.responseAutomations.responseStep.sourceNew', {
            defaultMessage: 'New response',
          }),
    },
    {
      id: 'existing',
      label: i18n.translate(
        'wazuh.responseAutomations.responseStep.sourceExisting',
        { defaultMessage: 'Use an existing one' },
      ),
    },
  ];

  return (
    <>
      {responses.length ? (
        <>
          <EuiButtonGroup
            legend={i18n.translate(
              'wazuh.responseAutomations.responseStep.sourceLegend',
              { defaultMessage: 'Active response to run' },
            )}
            options={sources}
            idSelected={form.responseSource}
            onChange={id => onChange({ responseSource: id as ResponseSource })}
            buttonSize='compressed'
            data-test-subj='responseAutomationsSource'
          />
          <EuiSpacer size='m' />
        </>
      ) : null}
      {form.responseSource === 'own' && sharedWith.length ? (
        <>
          <EuiCallOut
            size='s'
            color='warning'
            iconType='link'
            title={i18n.translate(
              'wazuh.responseAutomations.responseStep.shared',
              {
                defaultMessage:
                  'Changes to this response also apply to: {names}.',
                values: {
                  names: sharedWith.map(({ name }) => name).join(', '),
                },
              },
            )}
            data-test-subj='responseAutomationsShared'
          />
          <EuiSpacer size='m' />
        </>
      ) : null}
      {form.responseSource === 'own' ? (
        <OwnResponse {...props} />
      ) : (
        <ExistingResponse {...props} />
      )}
    </>
  );
};
