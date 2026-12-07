import React, { useState } from 'react';
import moment from 'moment';
import { i18n } from '@osd/i18n';
import {
  EuiFlexGroup,
  EuiFlexItem,
  EuiHealth,
  EuiIcon,
  EuiLink,
  EuiLoadingSpinner,
  EuiPopover,
  EuiSpacer,
  EuiText,
  EuiTextColor,
  EuiTitle,
  EuiToolTip,
} from '@elastic/eui';
import {
  DaemonState,
  DaemonStatus,
  NodeStatus,
  ReadinessBlocker,
  ReadyDetail,
  getContentSyncBlockers,
  getDaemonBlockers,
  getDaemonState,
  getNodeBlockers,
  getReadinessAdvice,
  getReadyDetails,
  getStateLabel,
} from './readiness';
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

const ReadyDetailRow: React.FC<{ detail: ReadyDetail }> = ({ detail }) => (
  <EuiFlexGroup
    gutterSize='m'
    alignItems='center'
    responsive={false}
    data-test-subj='server-readiness-detail'
  >
    <EuiFlexItem>
      <EuiText size='xs'>{detail.resource}</EuiText>
    </EuiFlexItem>
    <EuiFlexItem grow={false}>
      <EuiText size='xs' color='subdued'>
        {[
          detail.total !== undefined &&
            i18n.translate('wazuh.serverReadiness.availableOfTotal', {
              defaultMessage: '{available} of {total}',
              values: { available: detail.available, total: detail.total },
            }),
          detail.lastSync !== undefined && lastSyncText(detail.lastSync),
          detail.note,
        ]
          .filter(Boolean)
          .join(' · ')}
      </EuiText>
    </EuiFlexItem>
  </EuiFlexGroup>
);

/** The tile's second line as a link that opens what the daemon reports. */
const TilePopover: React.FC<{
  label: React.ReactNode;
  color: HealthColor | 'subdued';
  testSubj: string;
  className?: string;
  children: React.ReactNode;
}> = ({ label, color, testSubj, className, children }) => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <EuiPopover
      isOpen={isOpen}
      closePopover={() => setIsOpen(false)}
      panelPaddingSize='s'
      anchorPosition='downLeft'
      button={
        <EuiLink
          color={color}
          onClick={() => setIsOpen(open => !open)}
          data-test-subj={testSubj}
          className={className}
        >
          {label}
        </EuiLink>
      }
    >
      <div className='wzDaemonReadiness__popover'>{children}</div>
    </EuiPopover>
  );
};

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

const DaemonTile: React.FC<{ name: string; daemon: DaemonStatus }> = ({
  name,
  daemon,
}) => {
  const state = getDaemonState(daemon, name);
  const color = HEALTH_COLORS[state];
  // A stopped daemon has nothing more to say than its state.
  const blockers = getDaemonBlockers(daemon, name).filter(
    ({ resource }) => resource,
  );
  const meta = DAEMONS[name];
  const details = getReadyDetails(daemon);
  return (
    <div
      className='wzDaemonReadiness__tile'
      data-test-subj='server-readiness-daemon'
    >
      <EuiToolTip content={processText(daemon)}>
        <span
          className={`wzDaemonReadiness__bubble wzDaemonReadiness__bubble--${color}`}
          data-test-subj='server-readiness-process'
          aria-label={processText(daemon)}
          role='img'
          tabIndex={0}
        >
          <EuiIcon type={meta?.icon ?? 'compute'} color={color} />
        </span>
      </EuiToolTip>
      <div className='wzDaemonReadiness__shrink'>
        <EuiText size='s' className='wzDaemonReadiness__oneLine'>
          <strong title={name}>{shortName(name)}</strong>
        </EuiText>
        <EuiText size='xs' className='wzDaemonReadiness__oneLine'>
          {state === 'ready' ? (
            details.length ? (
              <TilePopover
                label={meta?.role()}
                color='subdued'
                testSubj='server-readiness-details-link'
                className='wzDaemonReadiness__roleLink'
              >
                {details.map((detail, index) => (
                  <ReadyDetailRow key={index} detail={detail} />
                ))}
              </TilePopover>
            ) : (
              <EuiTextColor color='subdued'>{meta?.role()}</EuiTextColor>
            )
          ) : blockers.length ? (
            <TilePopover
              label={<StateText state={state} />}
              color={color}
              testSubj='server-readiness-state-link'
            >
              {blockers.map((blocker, index) => (
                <BlockerRow key={index} blocker={blocker} daemonState={state} />
              ))}
            </TilePopover>
          ) : (
            <EuiTextColor color={color}>
              <StateText state={state} />
            </EuiTextColor>
          )}
        </EuiText>
      </div>
    </div>
  );
};

/** The daemons of a node; a daemon that is not ready links to what keeps it so. */
export const DaemonReadiness: React.FC<{ node: NodeStatus }> = ({ node }) => {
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
          <DaemonTile key={name} name={name} daemon={daemon} />
        ))}
      </div>
      {advice && (
        <>
          <EuiSpacer size='m' />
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
              </EuiText>
            </EuiFlexItem>
          </EuiFlexGroup>
        </>
      )}
    </>
  );
};
