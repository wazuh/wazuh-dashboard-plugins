import React from 'react';
import { i18n } from '@osd/i18n';
import { EuiBadge, EuiCallOut, EuiIcon, EuiText } from '@elastic/eui';
import { MIN_FULL_SUPPORT_AGENT_VERSION } from './legacy-agent';

/**
 * Page-level notice, shown once on the page of an agent below the version that
 * sends the inventory, FIM, SCA and vulnerability data, so the empty panels are
 * not read as a clean host.
 */
export const LegacyAgentBanner = () => (
  <EuiCallOut
    color='warning'
    iconType='alert'
    data-test-subj='wzLegacyAgentBanner'
    title={i18n.translate('wazuh.common.legacyAgent.banner.title', {
      defaultMessage:
        'This agent is below {version}: it only sends log events and findings',
      values: { version: MIN_FULL_SUPPORT_AGENT_VERSION },
    })}
  >
    <p>
      {i18n.translate('wazuh.common.legacyAgent.banner.body', {
        defaultMessage:
          'System inventory, file integrity monitoring, configuration assessment and vulnerability detection are not reported by agents of this version. Empty panels below are not a clean result. Upgrade the agent from the agents table to get this data.',
      })}
    </p>
  </EuiCallOut>
);

/** Badge for the title of a panel whose data a legacy agent does not send. */
export const LegacyAgentBadge = () => (
  <EuiBadge color='warning' data-test-subj='wzLegacyAgentBadge'>
    {i18n.translate('wazuh.common.legacyAgent.badge', {
      defaultMessage: 'Needs agent {version}+',
      values: { version: MIN_FULL_SUPPORT_AGENT_VERSION },
    })}
  </EuiBadge>
);

/** Muted body of a panel whose data a legacy agent does not send. */
export const LegacyAgentUnavailable = () => (
  <div
    data-test-subj='wzLegacyAgentUnavailable'
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: 14,
      border: '1px dashed #98a2b3',
      borderRadius: 6,
    }}
  >
    <EuiIcon type='lock' color='subdued' />
    <EuiText size='s' color='subdued'>
      {i18n.translate('wazuh.common.legacyAgent.unavailable', {
        defaultMessage: 'Not reported by this agent version',
      })}
    </EuiText>
  </div>
);

/**
 * Notice of the empty state of a state or inventory tab: the pinned agent does not send this data,
 * so the empty tab is not a clean result.
 */
export const LegacyAgentEmptyStateNotice = () => (
  <EuiCallOut
    size='s'
    color='warning'
    iconType='alert'
    data-test-subj='wzLegacyAgentEmptyStateNotice'
    title={i18n.translate('wazuh.common.legacyAgent.emptyState.title', {
      defaultMessage:
        'The pinned agent is below {version} and does not report this data',
      values: { version: MIN_FULL_SUPPORT_AGENT_VERSION },
    })}
  >
    <p>
      {i18n.translate('wazuh.common.legacyAgent.emptyState.body', {
        defaultMessage:
          'It only sends log events and findings, so this tab is empty for it. This is not a clean result. Upgrade the agent to get this data.',
      })}
    </p>
  </EuiCallOut>
);
