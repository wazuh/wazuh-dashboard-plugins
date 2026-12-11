import React from 'react';
import { i18n } from '@osd/i18n';
import { EuiCallOut } from '@elastic/eui';
import { MIN_FULL_SUPPORT_AGENT_VERSION } from './legacy-agent';

export type LegacyAgentDataKind =
  | 'inventory'
  | 'fim'
  | 'sca'
  | 'vulnerabilities';

const DATA_LABELS: Record<LegacyAgentDataKind, string> = {
  inventory: i18n.translate('wazuh.common.legacyAgent.data.inventory', {
    defaultMessage: 'system inventory',
  }),
  fim: i18n.translate('wazuh.common.legacyAgent.data.fim', {
    defaultMessage: 'file integrity monitoring',
  }),
  sca: i18n.translate('wazuh.common.legacyAgent.data.sca', {
    defaultMessage: 'configuration assessment',
  }),
  vulnerabilities: i18n.translate(
    'wazuh.common.legacyAgent.data.vulnerabilities',
    {
      defaultMessage: 'vulnerability detection',
    },
  ),
};

interface LegacyAgentNoticeProps {
  kind: LegacyAgentDataKind;
}

/**
 * Replaces the empty state of a panel when the agent is below the version that
 * sends its data, so an empty panel is not read as a clean host.
 */
export const LegacyAgentNotice = ({ kind }: LegacyAgentNoticeProps) => (
  <EuiCallOut
    size='s'
    color='warning'
    iconType='alert'
    data-test-subj='wzLegacyAgentNotice'
    title={i18n.translate('wazuh.common.legacyAgent.notice.title', {
      defaultMessage: 'No data: the agent version is below {version}',
      values: { version: MIN_FULL_SUPPORT_AGENT_VERSION },
    })}
  >
    <p>
      {i18n.translate('wazuh.common.legacyAgent.notice.body', {
        defaultMessage:
          'This agent only sends log events and findings, so there is no {data} data for it. This is not a clean result. Upgrade the agent to {version} or later to get it.',
        values: {
          data: DATA_LABELS[kind],
          version: MIN_FULL_SUPPORT_AGENT_VERSION,
        },
      })}
    </p>
  </EuiCallOut>
);
