import React, { useState } from 'react';
import {
  EuiCallOut,
  EuiCheckableCard,
  EuiComboBox,
  EuiFormRow,
  EuiSpacer,
  EuiText,
} from '@elastic/eui';
import { i18n } from '@osd/i18n';
import { useRequest } from '../hooks/use-request';
import { searchAgents } from '../services/agents';
import type { AutomationForm, ResponseLocation } from '../types';
import { LOCATION_LABELS } from '../utils/labels';
import type { FormErrors } from '../utils/validation';

interface LocationStepProps {
  form: AutomationForm;
  errors: FormErrors;
  onChange: (changes: Partial<AutomationForm>) => void;
}

const SEARCH_DELAY_MS = 300;

const LOCATIONS: { id: ResponseLocation; description: string }[] = [
  {
    id: 'local',
    description: i18n.translate(
      'wazuh.responseAutomations.locationStep.localDescription',
      { defaultMessage: 'The right choice for most responses.' },
    ),
  },
  {
    id: 'defined-agent',
    description: i18n.translate(
      'wazuh.responseAutomations.locationStep.definedAgentDescription',
      {
        defaultMessage:
          'Always the same agent, whichever one reported the finding. For example, a firewall.',
      },
    ),
  },
  {
    id: 'all',
    description: i18n.translate(
      'wazuh.responseAutomations.locationStep.allDescription',
      { defaultMessage: 'Every agent of your environment, on each match.' },
    ),
  },
];

const AgentPicker = ({ form, errors, onChange }: LocationStepProps) => {
  const [searchText, setSearchText] = useState('');
  const agents = useRequest(
    () => searchAgents(searchText),
    [searchText],
    SEARCH_DELAY_MS,
  );
  const options = (agents.data ?? []).map(({ id, name }) => ({
    label: `${name} (${id})`,
    value: id,
    key: id,
  }));
  const selected = form.agentId
    ? [
        options.find(({ value }) => value === form.agentId) ?? {
          label: form.agentId,
          value: form.agentId,
          key: form.agentId,
        },
      ]
    : [];

  return (
    <EuiFormRow
      fullWidth
      label={i18n.translate('wazuh.responseAutomations.locationStep.agent', {
        defaultMessage: 'Agent',
      })}
      isInvalid={Boolean(errors.agentId)}
      error={errors.agentId}
      helpText={
        agents.error
          ? i18n.translate(
              'wazuh.responseAutomations.locationStep.agentsUnavailable',
              {
                defaultMessage:
                  'The agents could not be listed. Enter the ID of the agent.',
              },
            )
          : undefined
      }
    >
      <EuiComboBox
        fullWidth
        compressed
        async
        singleSelection={{ asPlainText: true }}
        placeholder={i18n.translate(
          'wazuh.responseAutomations.locationStep.agentPlaceholder',
          { defaultMessage: 'Search by name or ID' },
        )}
        isInvalid={Boolean(errors.agentId)}
        isLoading={agents.loading}
        options={options}
        selectedOptions={selected}
        onSearchChange={setSearchText}
        onChange={([option]) =>
          onChange({ agentId: (option?.value as string) ?? '' })
        }
        onCreateOption={value => onChange({ agentId: value.trim() })}
        data-test-subj='responseAutomationsAgent'
      />
    </EuiFormRow>
  );
};

export const LocationStep = (props: LocationStepProps) => {
  const { form, onChange } = props;
  return (
    <div
      role='radiogroup'
      aria-label={i18n.translate(
        'wazuh.responseAutomations.locationStep.legend',
        {
          defaultMessage: 'Agents that run the response',
        },
      )}
    >
      {LOCATIONS.map(({ id, description }) => (
        <React.Fragment key={id}>
          <EuiCheckableCard
            id={`responseAutomationsLocation-${id}`}
            name='responseAutomationsLocation'
            label={
              <EuiText size='s'>
                <strong>{LOCATION_LABELS[id]}</strong>
                <br />
                <small>{description}</small>
              </EuiText>
            }
            value={id}
            checked={form.location === id}
            onChange={() => onChange({ location: id })}
          >
            {form.location === id && id === 'defined-agent' ? (
              <AgentPicker {...props} />
            ) : null}
          </EuiCheckableCard>
          <EuiSpacer size='s' />
        </React.Fragment>
      ))}
      {form.location === 'all' ? (
        <EuiCallOut
          size='s'
          color='warning'
          iconType='alert'
          title={i18n.translate(
            'wazuh.responseAutomations.locationStep.allWarning',
            {
              defaultMessage:
                'One false positive will affect your whole environment. Test the response on one agent first.',
            },
          )}
          data-test-subj='responseAutomationsAllWarning'
        />
      ) : null}
    </div>
  );
};
