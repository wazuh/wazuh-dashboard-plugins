import React from 'react';
import { i18n } from '@osd/i18n';
import {
  EuiBadge,
  EuiButton,
  EuiCallOut,
  EuiFlexGroup,
  EuiFlexItem,
  EuiHorizontalRule,
  EuiIcon,
  EuiLink,
  EuiPanel,
  EuiSpacer,
  EuiText,
  EuiTitle,
} from '@elastic/eui';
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
      defaultMessage: 'This agent is below {version}: it only sends log events',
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

export interface LegacyAgentEmptyStateProps {
  /** Test id of the module: `wz<testSubj>EmptyState` and `...Unpin`. */
  testSubj: string;
  /** Data the agent does not send, from `getLegacyAffectedAppData`. */
  data: string;
  agent: { id: string; name?: string };
  /** Unpins the agent. No button when it is not given. */
  onUnpin?: () => void;
  docs?: { href: string; label: string };
}

/**
 * Empty state of a state or inventory tab when the pinned agent does not send its data. It replaces
 * the standard empty state, whose advice (change the search) cannot help, so the empty tab is not
 * read as a clean result.
 */
export const LegacyAgentEmptyState = ({
  testSubj,
  data,
  agent,
  onUnpin,
  docs,
}: LegacyAgentEmptyStateProps) => (
  <EuiPanel
    hasBorder
    hasShadow={false}
    paddingSize='l'
    data-test-subj={`wz${testSubj}EmptyState`}
  >
    {/* A centered block, left aligned inside, like the standard empty state. */}
    <EuiFlexGroup
      gutterSize='l'
      alignItems='flexStart'
      responsive={false}
      style={{ maxWidth: 600, margin: '0 auto' }}
    >
      <EuiFlexItem grow={false}>
        <EuiIcon type='lock' size='xl' color='primary' />
      </EuiFlexItem>
      <EuiFlexItem>
        <div>
          <LegacyAgentBadge />
        </div>
        <EuiSpacer size='xs' />
        <EuiTitle size='xs'>
          <h2 data-test-subj='wzLegacyAgentEmptyStateTitle'>
            {i18n.translate('wazuh.common.legacyAgent.emptyState.title', {
              defaultMessage: '{data} is not reported by {agent}',
              values: {
                data,
                agent: agent.name
                  ? i18n.translate(
                      'wazuh.common.legacyAgent.emptyState.agentLabel',
                      {
                        defaultMessage: '{name} ({id})',
                        values: { name: agent.name, id: agent.id },
                      },
                    )
                  : agent.id,
              },
            })}
          </h2>
        </EuiTitle>
        <EuiSpacer size='xs' />
        <EuiText size='s'>
          <p>
            {i18n.translate('wazuh.common.legacyAgent.emptyState.body', {
              defaultMessage:
                'This agent is below {version} and only sends log events. An empty tab is not a clean result.',
              values: { version: MIN_FULL_SUPPORT_AGENT_VERSION },
            })}
          </p>
        </EuiText>
        {onUnpin ? (
          <>
            <EuiSpacer size='m' />
            <div>
              <EuiButton
                size='s'
                fill
                onClick={onUnpin}
                data-test-subj={`wz${testSubj}EmptyStateUnpin`}
              >
                {i18n.translate('wazuh.common.moduleEmptyState.unpinAgent', {
                  defaultMessage: 'Unpin agent',
                })}
              </EuiButton>
            </div>
          </>
        ) : null}
        {docs ? (
          <>
            <EuiHorizontalRule margin='m' />
            <EuiText size='s' color='subdued'>
              <p>
                <EuiLink
                  href={docs.href}
                  target='_blank'
                  rel='noopener noreferrer'
                  external
                  data-test-subj={`wz${testSubj}EmptyStateDocs`}
                >
                  {docs.label}
                </EuiLink>
              </p>
            </EuiText>
          </>
        ) : null}
      </EuiFlexItem>
    </EuiFlexGroup>
  </EuiPanel>
);
