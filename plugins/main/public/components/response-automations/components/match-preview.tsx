import React from 'react';
import {
  EuiCallOut,
  EuiFlexGroup,
  EuiFlexItem,
  EuiLoadingSpinner,
  EuiSpacer,
  EuiText,
} from '@elastic/eui';
import { i18n } from '@osd/i18n';
import { FormattedMessage } from '@osd/i18n/react';
import { PREVIEW_WINDOW_DAYS } from '../constants';
import type { RequestState } from '../hooks/use-request';
import { formatUIDate } from '../../../react-services/time-service';
import type { MatchPreview as MatchPreviewData } from '../services/automations-api';

/** From here on, the conditions are probably wider than intended. */
const MANY_MATCHES = 100;

interface MatchPreviewProps {
  preview: RequestState<MatchPreviewData | null>;
  executable: string;
  requiredField?: string;
  runsLocally: boolean;
}

const Subdued = ({ children }: { children: React.ReactNode }) => (
  <EuiText size='s' color='subdued'>
    <p>{children}</p>
  </EuiText>
);

const Warning = ({
  testSubj,
  children,
}: {
  testSubj: string;
  children: React.ReactNode;
}) => (
  <>
    <EuiSpacer size='s' />
    <EuiCallOut size='s' color='warning' data-test-subj={testSubj}>
      {children}
    </EuiCallOut>
  </>
);

/** What the automation would have done lately, so the user can judge the conditions. */
export const MatchPreview = ({
  preview: { loading, data, error },
  executable,
  requiredField,
  runsLocally,
}: MatchPreviewProps) => {
  if (error) {
    return (
      <Warning testSubj='responseAutomationsPreviewError'>
        <FormattedMessage
          id='wazuh.responseAutomations.matchPreview.error'
          defaultMessage='The matching findings could not be read: {error}'
          values={{ error }}
        />
      </Warning>
    );
  }
  if (loading) {
    return (
      <EuiFlexGroup gutterSize='s' alignItems='center' responsive={false}>
        <EuiFlexItem grow={false}>
          <EuiLoadingSpinner size='m' />
        </EuiFlexItem>
        <EuiFlexItem>
          <Subdued>
            {i18n.translate('wazuh.responseAutomations.matchPreview.loading', {
              defaultMessage: 'Checking past findings…',
            })}
          </Subdued>
        </EuiFlexItem>
      </EuiFlexGroup>
    );
  }
  if (!data) {
    return (
      <Subdued>
        {i18n.translate('wazuh.responseAutomations.matchPreview.incomplete', {
          defaultMessage:
            'Complete the conditions to see which past findings match them.',
        })}
      </Subdued>
    );
  }
  if (!data.total) {
    return (
      <div data-test-subj='responseAutomationsPreviewEmpty'>
        <Subdued>
          <FormattedMessage
            id='wazuh.responseAutomations.matchPreview.none'
            defaultMessage='No finding matched in the last {days} days. That is fine for something that has not happened yet. If you expected matches, review the conditions.'
            values={{ days: PREVIEW_WINDOW_DAYS }}
          />
        </Subdued>
      </div>
    );
  }
  return (
    <div data-test-subj='responseAutomationsPreview'>
      <EuiText size='s'>
        <p>
          <FormattedMessage
            id='wazuh.responseAutomations.matchPreview.matches'
            defaultMessage='{findings} matched in the last {days} days, on {agents}. The response would have run for each one.'
            values={{
              days: PREVIEW_WINDOW_DAYS,
              findings: (
                <strong>
                  {i18n.translate(
                    'wazuh.responseAutomations.matchPreview.findings',
                    {
                      defaultMessage:
                        '{count, plural, one {# finding} other {# findings}}',
                      values: { count: data.total },
                    },
                  )}
                </strong>
              ),
              agents: i18n.translate(
                'wazuh.responseAutomations.matchPreview.agents',
                {
                  defaultMessage:
                    '{count, plural, one {# agent} other {# agents}}',
                  values: { count: data.agents },
                },
              ),
            }}
          />
        </p>
      </EuiText>
      {data.total >= MANY_MATCHES ? (
        <Warning testSubj='responseAutomationsManyMatches'>
          {i18n.translate('wazuh.responseAutomations.matchPreview.many', {
            defaultMessage:
              'That is often. Add a condition if you want the response to run less.',
          })}
        </Warning>
      ) : null}
      {data.withoutRequiredField ? (
        <Warning testSubj='responseAutomationsMissingField'>
          <FormattedMessage
            id='wazuh.responseAutomations.matchPreview.missingField'
            defaultMessage='{count, plural, one {# of them has} other {# of them have}} no {field}. {executable} needs it, so it does nothing there.'
            values={{
              count: data.withoutRequiredField,
              field: <strong>{requiredField}</strong>,
              executable: <strong>{executable}</strong>,
            }}
          />
        </Warning>
      ) : null}
      {runsLocally && data.withoutAgent ? (
        <Warning testSubj='responseAutomationsMissingAgent'>
          {i18n.translate('wazuh.responseAutomations.matchPreview.noAgent', {
            defaultMessage:
              '{count, plural, one {# of them was} other {# of them were}} not reported by an agent, so the response has nowhere to run.',
            values: { count: data.withoutAgent },
          })}
        </Warning>
      ) : null}
      <EuiSpacer size='s' />
      <EuiText size='xs' color='subdued'>
        <ul className='responseAutomations__latest'>
          {data.latest.map(({ id, timestamp, title, agent }) => (
            <li key={id}>
              <strong>{title}</strong>
              <br />
              {[formatUIDate(timestamp), agent].filter(Boolean).join(' · ')}
            </li>
          ))}
        </ul>
      </EuiText>
    </div>
  );
};
