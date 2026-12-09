import React, { useState } from 'react';
import moment from 'moment';
import { i18n } from '@osd/i18n';
import {
  EuiCallOut,
  EuiFlexGroup,
  EuiFlexItem,
  EuiHealth,
  EuiIcon,
  EuiLink,
  EuiLoadingSpinner,
  EuiPopover,
  EuiPopoverFooter,
  EuiPopoverTitle,
  EuiSpacer,
  EuiText,
  EuiTextColor,
  EuiTitle,
} from '@elastic/eui';
import {
  DaemonState,
  DaemonStatus,
  NodeStatus,
  ReadinessBlocker,
  getContentSyncBlockers,
  getDaemonBlockers,
  getDaemonState,
  getNodeBlockers,
  getReadinessAdvice,
  getStateLabel,
} from './readiness';
import { getDaemonDetails, getFieldLabel } from './details';
import { DaemonDetails } from './daemon-details';
import { RedirectAppLinks } from '../../../../../src/plugins/opensearch_dashboards_react/public';
import { getCore } from '../../kibana-services';
import './daemon-readiness.scss';

type HealthColor = 'success' | 'warning' | 'danger';

const HEALTH_COLORS: Record<DaemonState, HealthColor> = {
  ready: 'success',
  updating: 'warning',
  notReady: 'warning',
  failed: 'danger',
  unavailable: 'danger',
  unreachable: 'danger',
  stopped: 'danger',
};

const DAEMONS: Record<string, { icon: string; role: () => string }> = {
  'wazuh-manager-analysisd': {
    icon: 'inspect',
    role: () =>
      i18n.translate('wazuh.serverReadiness.role.analysisd', {
        defaultMessage: 'Analysis engine',
      }),
  },
  'wazuh-manager-apid': {
    icon: 'console',
    role: () =>
      i18n.translate('wazuh.serverReadiness.role.apid', {
        defaultMessage: 'Server API',
      }),
  },
  'wazuh-manager-authd': {
    icon: 'lock',
    role: () =>
      i18n.translate('wazuh.serverReadiness.role.authd', {
        defaultMessage: 'Agent enrollment',
      }),
  },
  'wazuh-manager-clusterd': {
    icon: 'node',
    role: () =>
      i18n.translate('wazuh.serverReadiness.role.clusterd', {
        defaultMessage: 'Cluster',
      }),
  },
  'wazuh-manager-db': {
    icon: 'database',
    role: () =>
      i18n.translate('wazuh.serverReadiness.role.db', {
        defaultMessage: 'Database',
      }),
  },
  'wazuh-manager-modulesd': {
    icon: 'package',
    role: () =>
      i18n.translate('wazuh.serverReadiness.role.modulesd', {
        defaultMessage: 'Modules',
      }),
  },
  'wazuh-manager-remoted': {
    icon: 'online',
    role: () =>
      i18n.translate('wazuh.serverReadiness.role.remoted', {
        defaultMessage: 'Agent connections',
      }),
  },
};

const shortName = (name: string) => name.replace(/^wazuh-manager-/, '');

const adviceText = (advice: 'wait' | 'act', delaysFindings: boolean) => {
  if (advice === 'wait') {
    return delaysFindings
      ? i18n.translate('wazuh.serverReadiness.advice.waitFindings', {
          defaultMessage:
            "New findings may be delayed until the sync completes. If it doesn't finish, check the manager logs on this node.",
        })
      : i18n.translate('wazuh.serverReadiness.advice.wait', {
          defaultMessage:
            "No action needed while it syncs. If it doesn't finish, check the manager logs on this node.",
        });
  }
  return delaysFindings
    ? i18n.translate('wazuh.serverReadiness.advice.actFindings', {
        defaultMessage:
          'Check the manager logs on this node. New findings may be delayed until the content sync completes.',
      })
    : i18n.translate('wazuh.serverReadiness.advice.act', {
        defaultMessage: 'Check the manager logs on this node.',
      });
};

const summaryText = (ready: boolean, advice: 'wait' | 'act' | null) => {
  if (ready) {
    return i18n.translate('wazuh.serverReadiness.summary.ready', {
      defaultMessage: 'Ready',
    });
  }
  if (advice === 'wait') {
    return i18n.translate('wazuh.serverReadiness.summary.syncing', {
      defaultMessage: 'Not ready · syncing',
    });
  }
  if (advice === 'act') {
    return i18n.translate('wazuh.serverReadiness.summary.needsAttention', {
      defaultMessage: 'Not ready · needs attention',
    });
  }
  return i18n.translate('wazuh.serverReadiness.summary.notReady', {
    defaultMessage: 'Not ready',
  });
};

const lastSyncText = (lastSync: number) =>
  lastSync > 0
    ? i18n.translate('wazuh.serverReadiness.lastSync', {
        defaultMessage: 'Last synced {time}',
        values: { time: moment.unix(lastSync).fromNow() },
      })
    : i18n.translate('wazuh.serverReadiness.neverSynced', {
        defaultMessage: 'Never synced',
      });

const StateText: React.FC<{ state: DaemonState }> = ({ state }) => (
  <>
    {state === 'updating' && (
      <EuiLoadingSpinner size='s' className='wzDaemonReadiness__spinner' />
    )}
    {getStateLabel(state)}
  </>
);

const BlockerRow: React.FC<{
  blocker: ReadinessBlocker;
  daemonState: DaemonState;
}> = ({ blocker, daemonState }) => (
  <div data-test-subj='server-readiness-blocker'>
    <EuiFlexGroup gutterSize='m' alignItems='center' responsive={false}>
      <EuiFlexItem>
        <EuiText size='xs'>{blocker.resource}</EuiText>
      </EuiFlexItem>
      {/* The link that opened the popover already says the daemon's state. */}
      {blocker.state !== daemonState && (
        <EuiFlexItem grow={false}>
          <EuiHealth color={HEALTH_COLORS[blocker.state]}>
            <EuiText size='xs'>
              <StateText state={blocker.state} />
            </EuiText>
          </EuiHealth>
        </EuiFlexItem>
      )}
    </EuiFlexGroup>
    {blocker.lastSync !== undefined && (
      <EuiText size='xs' color='subdued'>
        {lastSyncText(blocker.lastSync)}
      </EuiText>
    )}
    {blocker.detail && (
      <EuiText size='xs' color='subdued'>
        {blocker.detail}
      </EuiText>
    )}
  </div>
);

/** Running and ready, as the old status dot said on hover. */
const processText = (daemon: DaemonStatus) => {
  if (daemon?.running === false) {
    return i18n.translate('wazuh.serverReadiness.process.stopped', {
      defaultMessage: 'Not running',
    });
  }
  return daemon?.ready === true
    ? i18n.translate('wazuh.serverReadiness.process.ready', {
        defaultMessage: 'Running · Ready',
      })
    : i18n.translate('wazuh.serverReadiness.process.notReady', {
        defaultMessage: 'Running · Not ready',
      });
};

const SEVERITY: DaemonState[] = [
  'updating',
  'unavailable',
  'unreachable',
  'failed',
];

/**
 * Blockers of one group read as one line: the group in the popover lists them one by one.
 * A group with a single blocker keeps its own line, which names it.
 */
const summarizeBlockers = (blockers: ReadinessBlocker[]) => {
  const byGroup = new Map<string, ReadinessBlocker[]>();
  blockers.forEach(blocker => {
    if (blocker.group) {
      byGroup.set(blocker.group, [
        ...(byGroup.get(blocker.group) ?? []),
        blocker,
      ]);
    }
  });
  const done = new Set<string>();
  return blockers.flatMap((blocker): ReadinessBlocker[] => {
    const group = blocker.group && byGroup.get(blocker.group);
    if (!group || group.length < 2) {
      return [blocker];
    }
    if (done.has(blocker.group as string)) {
      return [];
    }
    done.add(blocker.group as string);
    return [
      {
        resource: i18n.translate('wazuh.serverReadiness.blockerGroup', {
          defaultMessage: '{group}: {count} not ready',
          values: {
            group: getFieldLabel(blocker.group as string),
            count: group.length,
          },
        }),
        state: group
          .map(({ state }) => state)
          .reduce((worst, state) =>
            SEVERITY.indexOf(state) > SEVERITY.indexOf(worst) ? state : worst,
          ),
      },
    ];
  });
};

const viewLogsText = () =>
  i18n.translate('wazuh.serverReadiness.viewLogs', {
    defaultMessage: 'View logs',
  });

const DaemonPopoverContent: React.FC<{
  name: string;
  daemon: DaemonStatus;
  state: DaemonState;
  blockers: ReadinessBlocker[];
  logsUrl?: string;
}> = ({ name, daemon, state, blockers, logsUrl }) => {
  const meta = DAEMONS[name];
  // The callout already quotes the manager's own explanation.
  const quotesReason = blockers.some(({ detail }) => detail);
  const details = getDaemonDetails(
    quotesReason
      ? Object.fromEntries(
          Object.entries(daemon).filter(([key]) => key !== 'reason'),
        )
      : daemon,
  );
  return (
    <div data-test-subj='server-readiness-popover'>
      <EuiPopoverTitle paddingSize='s'>
        <EuiFlexGroup
          gutterSize='m'
          alignItems='center'
          justifyContent='spaceBetween'
          responsive={false}
        >
          <EuiFlexItem className='wzDaemonReadiness__shrink'>
            <EuiText size='s' className='wzDaemonReadiness__oneLine'>
              <strong title={name}>{shortName(name)}</strong>
            </EuiText>
          </EuiFlexItem>
          <EuiFlexItem grow={false}>
            {/* The dot says the state: no spinner beside it. */}
            <EuiHealth color={HEALTH_COLORS[state]}>
              <EuiText size='xs'>{getStateLabel(state)}</EuiText>
            </EuiHealth>
          </EuiFlexItem>
        </EuiFlexGroup>
        <EuiText
          size='xs'
          color='subdued'
          data-test-subj='server-readiness-process'
        >
          {[meta?.role(), processText(daemon)].filter(Boolean).join(' · ')}
        </EuiText>
      </EuiPopoverTitle>
      <div className='wzDaemonReadiness__popoverBody'>
        {blockers.length > 0 && (
          <EuiCallOut
            size='s'
            color={HEALTH_COLORS[state] === 'danger' ? 'danger' : 'warning'}
            iconType='alert'
            title={i18n.translate('wazuh.serverReadiness.blockersTitle', {
              defaultMessage: 'What keeps it from being ready',
            })}
          >
            <div className='wzDaemonReadiness__blockers'>
              {summarizeBlockers(blockers).map((blocker, index) => (
                <BlockerRow key={index} blocker={blocker} daemonState={state} />
              ))}
            </div>
          </EuiCallOut>
        )}
        {details.length ? (
          <DaemonDetails nodes={details} path={name} />
        ) : (
          <EuiText
            size='xs'
            color='subdued'
            data-test-subj='server-readiness-no-details'
          >
            {i18n.translate('wazuh.serverReadiness.noDetails', {
              defaultMessage: 'The daemon reports no other details.',
            })}
          </EuiText>
        )}
      </div>
      {logsUrl && (
        <EuiPopoverFooter paddingSize='s'>
          {/* Opens the Logs app without reloading the page; a new tab still works. */}
          <RedirectAppLinks application={getCore().application}>
            <EuiText size='xs'>
              <EuiLink
                href={logsUrl}
                data-test-subj='server-readiness-logs-link'
              >
                {viewLogsText()}
              </EuiLink>
            </EuiText>
          </RedirectAppLinks>
        </EuiPopoverFooter>
      )}
    </div>
  );
};

/** The whole tile opens what the daemon reports. */
const DaemonTile: React.FC<{
  name: string;
  daemon: DaemonStatus;
  logsUrl?: string;
}> = ({ name, daemon, logsUrl }) => {
  const [isOpen, setIsOpen] = useState(false);
  const panelId = `wzDaemonReadiness-${name}`;
  const state = getDaemonState(daemon, name);
  const color = HEALTH_COLORS[state];
  // A stopped daemon has nothing more to say than its state.
  const blockers = getDaemonBlockers(daemon, name).filter(
    ({ resource }) => resource,
  );
  const meta = DAEMONS[name];
  return (
    <EuiPopover
      isOpen={isOpen}
      closePopover={() => setIsOpen(false)}
      panelPaddingSize='none'
      anchorPosition='downLeft'
      display='block'
      initialFocus={`#${panelId}`}
      className='wzDaemonReadiness__cell'
      button={
        <button
          type='button'
          className={`wzDaemonReadiness__tile${
            isOpen ? ' wzDaemonReadiness__tile--open' : ''
          }`}
          aria-expanded={isOpen}
          aria-haspopup='dialog'
          onClick={() => setIsOpen(open => !open)}
          data-test-subj='server-readiness-daemon'
        >
          <span
            className={`wzDaemonReadiness__bubble wzDaemonReadiness__bubble--${color}`}
            aria-hidden
          >
            <EuiIcon type={meta?.icon ?? 'compute'} color={color} />
          </span>
          <span className='wzDaemonReadiness__shrink'>
            <EuiText size='s' className='wzDaemonReadiness__oneLine'>
              <strong title={name}>{shortName(name)}</strong>
            </EuiText>
            <EuiText size='xs' className='wzDaemonReadiness__oneLine'>
              {state === 'ready' ? (
                <EuiTextColor color='subdued'>{meta?.role()}</EuiTextColor>
              ) : (
                <EuiTextColor color={color}>
                  <StateText state={state} />
                </EuiTextColor>
              )}
            </EuiText>
          </span>
          <EuiIcon
            type='arrowDown'
            size='s'
            color='subdued'
            aria-hidden
            className='wzDaemonReadiness__chevron'
          />
        </button>
      }
    >
      <div className='wzDaemonReadiness__popover' id={panelId} tabIndex={-1}>
        <DaemonPopoverContent
          name={name}
          daemon={daemon}
          state={state}
          blockers={blockers}
          logsUrl={logsUrl}
        />
      </div>
    </EuiPopover>
  );
};

/** The daemons of a node; each tile opens what the daemon reports. */
export const DaemonReadiness: React.FC<{
  node: NodeStatus;
  /** Where the node's logs are, filtered by a daemon when one is given. */
  getLogsUrl?: (daemon?: string) => string;
}> = ({ node, getLogsUrl }) => {
  const daemons = Object.entries(node ?? {})
    .filter(([key, value]) => key !== 'ready' && typeof value === 'object')
    .sort(([a], [b]) => a.localeCompare(b)) as [string, DaemonStatus][];
  const advice = getReadinessAdvice(
    getNodeBlockers(node).flatMap(({ blockers }) => blockers),
  );
  const ready = node?.ready === true;
  const summaryColor = ready
    ? 'success'
    : advice === 'act'
    ? 'danger'
    : 'warning';

  return (
    <>
      <EuiFlexGroup alignItems='center' gutterSize='m' responsive={false} wrap>
        <EuiFlexItem grow={false}>
          <EuiTitle size='m'>
            <h2>
              {i18n.translate('wazuh.serverStatus.daemons.title', {
                defaultMessage: 'Daemons',
              })}
            </h2>
          </EuiTitle>
        </EuiFlexItem>
        <EuiFlexItem grow={false}>
          <EuiHealth
            color={summaryColor}
            data-test-subj='server-readiness-summary'
          >
            {summaryText(ready, advice)}
          </EuiHealth>
        </EuiFlexItem>
      </EuiFlexGroup>
      <EuiSpacer size='m' />
      <div className='wzDaemonReadiness__grid'>
        {daemons.map(([name, daemon]) => (
          <DaemonTile
            key={name}
            name={name}
            daemon={daemon}
            logsUrl={getLogsUrl?.(name)}
          />
        ))}
      </div>
      {advice && (
        <>
          <EuiSpacer size='m' />
          <RedirectAppLinks application={getCore().application}>
            <EuiFlexGroup
              gutterSize='s'
              responsive={false}
              data-test-subj='server-readiness-advice'
            >
              <EuiFlexItem grow={false}>
                {/* Inside text of the same size, the icon centres on the first line. */}
                <EuiText size='xs'>
                  <EuiIcon type='iInCircle' color='subdued' aria-hidden />
                </EuiText>
              </EuiFlexItem>
              <EuiFlexItem>
                <EuiText size='xs' color='subdued'>
                  {adviceText(advice, getContentSyncBlockers(node).length > 0)}
                  {getLogsUrl && (
                    <>
                      {' '}
                      <EuiLink
                        href={getLogsUrl()}
                        data-test-subj='server-readiness-advice-logs-link'
                      >
                        {viewLogsText()}
                      </EuiLink>
                    </>
                  )}
                </EuiText>
              </EuiFlexItem>
            </EuiFlexGroup>
          </RedirectAppLinks>
        </>
      )}
    </>
  );
};
