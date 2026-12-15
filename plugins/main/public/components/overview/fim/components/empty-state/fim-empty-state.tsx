import React from 'react';
import { EuiCode, EuiLoadingSpinner } from '@elastic/eui';
import { i18n } from '@osd/i18n';
import { FormattedMessage } from '@osd/i18n/react';
import { useSelector } from 'react-redux';
import {
  ModuleEmptyState,
  ModuleEmptyStateList,
  unpinPinnedAgent,
} from '../../../../common/no-results/module-empty-state';
import {
  getSearchHint,
  getSearchOrTimeRangeHint,
} from '../../../../common/no-results/module-empty-state-texts';
import { DOCS_PATHS } from '../../../../../../common/services/docs-paths';
import {
  MonitoredDirectories,
  useMonitoredDirectories,
} from './use-monitored-directories';

type EmptyStateKind = 'findings' | 'dashboard';

interface FimEmptyStateProps {
  /** Tab the empty state is shown in: Findings lists changes, Dashboard the current state. */
  kind: EmptyStateKind;
  /** Pinned agent, an empty object when no agent is pinned. */
  agent?: { id?: string; name?: string };
  /** Unpins the agent so the tab shows all agents. */
  onUnpinAgent: () => void;
}

const getTitle = (kind: EmptyStateKind) =>
  kind === 'findings'
    ? i18n.translate('wazuh.fileIntegrityMonitoring.emptyState.findingsTitle', {
        defaultMessage: 'No file changes found',
      })
    : i18n.translate(
        'wazuh.fileIntegrityMonitoring.emptyState.dashboardTitle',
        {
          defaultMessage: 'No monitored files found',
        },
      );

/** Names the pinned agent in the title, so the user sees which agent filters the tab. */
const getPinnedAgentTitle = (
  kind: EmptyStateKind,
  { id, name }: { id: string; name?: string },
) => {
  const agent = name ? `${name} (${id})` : id;
  return kind === 'findings'
    ? i18n.translate(
        'wazuh.fileIntegrityMonitoring.emptyState.findingsTitleForAgent',
        {
          defaultMessage: 'No file changes found for {agent}',
          values: { agent },
        },
      )
    : i18n.translate(
        'wazuh.fileIntegrityMonitoring.emptyState.dashboardTitleForAgent',
        {
          defaultMessage: 'No monitored files found for {agent}',
          values: { agent },
        },
      );
};

/**
 * `withCurrentState` says that the Dashboard and Inventory can have data while Findings is empty;
 * it is left out when the pinned agent monitors nothing, so the text does not contradict it.
 */
const getDescription = (kind: EmptyStateKind, withCurrentState: boolean) =>
  kind === 'findings' && !withCurrentState
    ? i18n.translate(
        'wazuh.fileIntegrityMonitoring.emptyState.findingsDescriptionShort',
        {
          defaultMessage:
            "Findings list the changes detected after each file's baseline was recorded.",
        },
      )
    : kind === 'findings'
    ? i18n.translate(
        'wazuh.fileIntegrityMonitoring.emptyState.findingsDescription',
        {
          defaultMessage:
            "Findings list the changes detected after each file's baseline was recorded. This tab can be empty while the Dashboard and Inventory show the monitored files.",
        },
      )
    : i18n.translate(
        'wazuh.fileIntegrityMonitoring.emptyState.dashboardDescription',
        {
          defaultMessage:
            'Monitored files appear after the agents scan their monitored directories and record a baseline.',
        },
      );

/** What to try: Findings are filtered by the time range, the Dashboard state is not. */
const getHint = (kind: EmptyStateKind) =>
  kind === 'findings' ? getSearchOrTimeRangeHint() : getSearchHint();

const getEndpointStatusMessage = (
  status: Exclude<MonitoredDirectories['status'], 'loading' | 'monitored'>,
) => {
  switch (status) {
    case 'none':
      return i18n.translate(
        'wazuh.fileIntegrityMonitoring.emptyState.noDirectories',
        {
          defaultMessage: 'This endpoint reports no monitored directories.',
        },
      );
    case 'disabled':
      return i18n.translate(
        'wazuh.fileIntegrityMonitoring.emptyState.moduleDisabled',
        {
          defaultMessage:
            'File Integrity Monitoring is disabled on this endpoint.',
        },
      );
    case 'not-reported':
      return i18n.translate(
        'wazuh.fileIntegrityMonitoring.emptyState.notReported',
        {
          defaultMessage:
            "This endpoint hasn't reported its configuration yet.",
        },
      );
    default:
      return i18n.translate(
        'wazuh.fileIntegrityMonitoring.emptyState.loadError',
        {
          defaultMessage:
            "The monitored directories of this endpoint couldn't be loaded.",
        },
      );
  }
};

const EndpointDirectories = ({
  directories,
}: {
  directories: MonitoredDirectories;
}) => {
  switch (directories.status) {
    case 'loading':
      return (
        <p>
          <EuiLoadingSpinner size='s' />{' '}
          {i18n.translate(
            'wazuh.fileIntegrityMonitoring.emptyState.loadingDirectories',
            {
              defaultMessage: 'Loading the monitored directories',
            },
          )}
        </p>
      );
    case 'monitored':
      return (
        <>
          <p>
            {i18n.translate(
              'wazuh.fileIntegrityMonitoring.emptyState.monitoredDirectories',
              {
                defaultMessage: 'Monitored directories:',
              },
            )}
          </p>
          <ModuleEmptyStateList
            data-test-subj='wzFimEmptyStateDirectories'
            items={directories.directories.map(directory => (
              <EuiCode key={directory}>{directory}</EuiCode>
            ))}
          />
        </>
      );
    default:
      return <p>{getEndpointStatusMessage(directories.status)}</p>;
  }
};

/**
 * Shown instead of the default no results callout of the File Integrity Monitoring tabs, with the
 * same layout. Says what to try, which directories the pinned agent monitors and how to add more,
 * and offers to unpin the agent.
 */
export const FimEmptyStateView = ({
  kind,
  agent,
  onUnpinAgent,
}: FimEmptyStateProps) => {
  const agentId = agent?.id;
  const directories = useMonitoredDirectories(agentId);
  const pinned = agentId ? directories : undefined;

  return (
    <ModuleEmptyState
      testSubj='Fim'
      showLegacyAgentNotice={kind === 'dashboard'}
      title={
        agentId
          ? getPinnedAgentTitle(kind, { ...agent, id: agentId })
          : getTitle(kind)
      }
      onUnpinAgent={pinned ? onUnpinAgent : undefined}
      docs={{
        path: DOCS_PATHS.fileIntegrityMonitoringConfigure,
        label: i18n.translate(
          'wazuh.fileIntegrityMonitoring.emptyState.addDirectoriesLink',
          {
            defaultMessage: 'How to configure File Integrity Monitoring',
          },
        ),
      }}
      hint={getHint(kind)}
    >
      <p>
        {getDescription(
          kind,
          !pinned || ['loading', 'monitored'].includes(pinned.status),
        )}
      </p>
      {pinned ? (
        <EndpointDirectories directories={pinned} />
      ) : (
        <p>
          <FormattedMessage
            id='wazuh.fileIntegrityMonitoring.emptyState.selectAgent'
            defaultMessage='Use {exploreAgent} to see the directories an agent monitors.'
            values={{
              exploreAgent: (
                <strong>
                  {i18n.translate(
                    'wazuh.fileIntegrityMonitoring.emptyState.exploreAgentButtonName',
                    { defaultMessage: 'Explore agent' },
                  )}
                </strong>
              ),
            }}
          />
        </p>
      )}
    </ModuleEmptyState>
  );
};

interface PinnedAgentState {
  appStateReducers?: { currentAgentData?: { id?: string; name?: string } };
}

/** Empty state of the File Integrity Monitoring tabs for the pinned agent, if any. */
export const FimEmptyState = ({ kind }: Pick<FimEmptyStateProps, 'kind'>) => {
  const agent = useSelector(
    (state: PinnedAgentState) => state.appStateReducers?.currentAgentData,
  );

  return (
    <FimEmptyStateView
      kind={kind}
      agent={agent}
      onUnpinAgent={unpinPinnedAgent}
    />
  );
};
