import React from 'react';
import {
  EuiButton,
  EuiButtonEmpty,
  EuiCallOut,
  EuiHorizontalRule,
  EuiPanel,
  EuiSpacer,
  EuiSwitch,
  EuiText,
  EuiTitle,
} from '@elastic/eui';
import { i18n } from '@osd/i18n';
import { FormattedMessage } from '@osd/i18n/react';
import { SHIPPED_EXECUTABLES } from '../constants';
import { useRequest } from '../hooks/use-request';
import { fetchMatchPreview } from '../services/automations-api';
import type { AutomationForm, RuleOption } from '../types';
import { buildQuery, isCompleteCondition } from '../utils/conditions';
import { LOCATION_LABELS, REPLAY_NOTICE } from '../utils/labels';
import { ConditionsText } from './conditions-text';
import { MatchPreview } from './match-preview';
import { RevertText } from './revert-text';

interface SummaryPanelProps {
  /** The form, with the settings of the existing response when it uses one. */
  form: AutomationForm;
  rules: RuleOption[];
  availableCategories: string[];
  /** The conditions are complete and the indexer accepts them. */
  canPreview: boolean;
  isEditing: boolean;
  /** The automation was off, and saving turns it on. */
  isTurningOn: boolean;
  saving: boolean;
  saveError: string | null;
  onChange: (changes: Partial<AutomationForm>) => void;
  onSave: () => void;
  onCancel: () => void;
}

const PREVIEW_DELAY_MS = 500;

const Pending = ({ children }: { children: string }) => (
  <span className='responseAutomations__pending'>{children}</span>
);

const Term = ({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) => (
  <>
    <EuiText size='xs' color='subdued'>
      <span>{title}</span>
    </EuiText>
    <EuiText size='s'>{children}</EuiText>
    <EuiSpacer size='s' />
  </>
);

export const SummaryPanel = ({
  form,
  rules,
  availableCategories,
  canPreview,
  isEditing,
  isTurningOn,
  saving,
  saveError,
  onChange,
  onSave,
  onCancel,
}: SummaryPanelProps) => {
  const hasConditions = form.conditions.some(isCompleteCondition);
  const requiredField = SHIPPED_EXECUTABLES[form.executable]?.requiredField;
  const query = canPreview ? buildQuery(form.conditions, form.match) : '';
  const categories = form.categories.length
    ? form.categories
    : availableCategories;
  const preview = useRequest(
    () =>
      query
        ? fetchMatchPreview(query, categories, requiredField)
        : Promise.resolve(null),
    [query, categories.join(), requiredField],
    PREVIEW_DELAY_MS,
  );

  return (
    <EuiPanel
      paddingSize='m'
      hasShadow={false}
      className='responseAutomations__summary'
      data-test-subj='responseAutomationsSummary'
    >
      <EuiTitle size='xs'>
        <h2>
          {i18n.translate('wazuh.responseAutomations.summary.title', {
            defaultMessage: 'What will happen',
          })}
        </h2>
      </EuiTitle>
      <EuiSpacer size='s' />
      <div aria-live='polite'>
        <Term
          title={i18n.translate('wazuh.responseAutomations.summary.when', {
            defaultMessage: 'When a finding matches',
          })}
        >
          {hasConditions ? (
            <ConditionsText
              conditions={form.conditions}
              match={form.match}
              rules={rules}
            />
          ) : (
            <Pending>
              {i18n.translate(
                'wazuh.responseAutomations.summary.noConditions',
                {
                  defaultMessage: 'Choose a rule or another condition',
                },
              )}
            </Pending>
          )}
        </Term>
        <Term
          title={i18n.translate('wazuh.responseAutomations.summary.run', {
            defaultMessage: 'Run',
          })}
        >
          {form.executable ? (
            <>
              <strong>{form.executable}</strong>
              <br />
              <RevertText revert={form.revert} seconds={form.timeoutSeconds} />
            </>
          ) : (
            <Pending>
              {i18n.translate('wazuh.responseAutomations.summary.noResponse', {
                defaultMessage: 'Choose what to run',
              })}
            </Pending>
          )}
        </Term>
        <Term
          title={i18n.translate('wazuh.responseAutomations.summary.where', {
            defaultMessage: 'On',
          })}
        >
          {form.location === 'defined-agent' && form.agentId ? (
            <FormattedMessage
              id='wazuh.responseAutomations.summary.agent'
              defaultMessage='Agent {id}'
              values={{ id: <strong>{form.agentId}</strong> }}
            />
          ) : (
            LOCATION_LABELS[form.location]
          )}
        </Term>
      </div>
      <EuiHorizontalRule margin='s' />
      <EuiTitle size='xxs'>
        <h3>
          {i18n.translate('wazuh.responseAutomations.summary.previewTitle', {
            defaultMessage: 'Tested on past findings',
          })}
        </h3>
      </EuiTitle>
      <EuiSpacer size='xs' />
      <MatchPreview
        preview={preview}
        executable={form.executable}
        requiredField={requiredField}
        runsLocally={form.location === 'local'}
      />
      <EuiHorizontalRule margin='s' />
      <EuiSwitch
        compressed
        label={
          isEditing
            ? i18n.translate('wazuh.responseAutomations.summary.enabled', {
                defaultMessage: 'Automation on',
              })
            : i18n.translate('wazuh.responseAutomations.summary.enable', {
                defaultMessage: 'Turn it on when created',
              })
        }
        checked={form.enabled}
        onChange={event => onChange({ enabled: event.target.checked })}
        data-test-subj='responseAutomationsEnabled'
      />
      {isTurningOn ? (
        <EuiText size='xs' color='subdued'>
          <p>{REPLAY_NOTICE}</p>
        </EuiText>
      ) : null}
      <EuiSpacer size='m' />
      {saveError ? (
        <>
          <EuiCallOut
            size='s'
            color='danger'
            iconType='alert'
            title={i18n.translate(
              'wazuh.responseAutomations.summary.saveError',
              {
                defaultMessage: 'The automation was not saved',
              },
            )}
            data-test-subj='responseAutomationsSaveError'
          >
            {saveError}
          </EuiCallOut>
          <EuiSpacer size='s' />
        </>
      ) : null}
      <EuiButton
        fill
        fullWidth
        size='s'
        isLoading={saving}
        onClick={onSave}
        data-test-subj='responseAutomationsSave'
      >
        {isEditing
          ? i18n.translate('wazuh.responseAutomations.summary.save', {
              defaultMessage: 'Save changes',
            })
          : i18n.translate('wazuh.responseAutomations.summary.create', {
              defaultMessage: 'Create automation',
            })}
      </EuiButton>
      {saving ? (
        <EuiText size='xs' color='subdued' textAlign='center'>
          <p role='status'>
            {i18n.translate('wazuh.responseAutomations.summary.saving', {
              defaultMessage: 'Saving. This can take about 10 seconds.',
            })}
          </p>
        </EuiText>
      ) : null}
      <EuiSpacer size='xs' />
      <EuiButtonEmpty
        size='s'
        style={{ width: '100%' }}
        isDisabled={saving}
        onClick={onCancel}
        data-test-subj='responseAutomationsCancel'
      >
        {i18n.translate('wazuh.responseAutomations.summary.cancel', {
          defaultMessage: 'Cancel',
        })}
      </EuiButtonEmpty>
    </EuiPanel>
  );
};
