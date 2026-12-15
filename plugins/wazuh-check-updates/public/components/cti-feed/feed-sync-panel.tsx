import React, { useEffect, useState } from 'react';
import { i18n } from '@osd/i18n';
import {
  EuiBadge,
  EuiButton,
  EuiButtonIcon,
  EuiCallOut,
  EuiFlexGroup,
  EuiFlexItem,
  EuiIcon,
  EuiLoadingContent,
  EuiLoadingSpinner,
  EuiPanel,
  EuiProgress,
  EuiSpacer,
  EuiText,
  EuiTitle,
  EuiToolTip,
} from '@elastic/eui';
import type { CtiConsumer } from '../../../common/cti-consumers';
import {
  ConsumerSyncState,
  FeedSyncSummary,
  getConsumerSyncState,
  getSyncProgressStage,
} from '../../services/cti-consumer-sync-state';
import {
  getFeedCatalogLabel,
  getFeedMetadata,
  sortFeeds,
} from './feed-metadata';
import { FeedSyncBadge } from './feed-sync-badge';
import { FeedDetailsFlyout } from './feed-details-flyout';
import { CtiTimestamp } from './cti-timestamp';
import { FeedContentLine, hasFeedContent } from './feed-content';
import type { FeedContentCounts } from '../../services/cti-feed';
import { getCore } from '../../plugin-services';
import { RedirectAppLinks } from '../../../../../src/plugins/opensearch_dashboards_react/public';

/** Stable key of a feed across reads: its `type`, or its `name` if missing. */
const getFeedKey = (consumer: CtiConsumer) => consumer.type || consumer.name;

interface SummaryView {
  iconType: string;
  iconColor: string;
  title: string;
  /** Shown under the title. */
  description?: string;
}

/**
 * `checking`: an update is known to be running, but no feed shows it syncing yet (it
 * may never, when there is nothing new).
 * `notReached`: the last update check ended without the indexer recording it, so it did
 * not reach Wazuh CTI; the feeds keep their content.
 * `planChangePending`: the plan changed, but the feeds still hold the content of the
 * previous one (see `isPlanChangePending`).
 */
type PanelSummary =
  | FeedSyncSummary
  | 'checking'
  | 'notReached'
  | 'planChangePending';

function getSummaryView(
  summary: PanelSummary,
  planName: string | undefined,
): SummaryView {
  switch (summary) {
    case 'planChangePending':
      return {
        iconType: 'clock',
        iconColor: 'primary',
        title: planName
          ? i18n.translate(
              'wazuhCheckUpdates.ctiFeed.sync.planChangePendingTitle',
              {
                defaultMessage: 'The {planName} feed content is on its way',
                values: { planName },
              },
            )
          : i18n.translate(
              'wazuhCheckUpdates.ctiFeed.sync.planChangePendingNoNameTitle',
              { defaultMessage: 'The content of the new plan is on its way' },
            ),
      };
    case 'checking':
      return {
        iconType: 'refresh',
        iconColor: 'primary',
        title: i18n.translate('wazuhCheckUpdates.ctiFeed.sync.checkingTitle', {
          defaultMessage: 'Content update in progress',
        }),
      };
    case 'notReached':
      return {
        iconType: 'offline',
        iconColor: 'subdued',
        title: i18n.translate(
          'wazuhCheckUpdates.ctiFeed.sync.notReachedTitle',
          { defaultMessage: 'Could not check Wazuh CTI for new content' },
        ),
        description: i18n.translate(
          'wazuhCheckUpdates.ctiFeed.sync.notReachedDescription',
          {
            defaultMessage:
              'Wazuh Cyber Threat Intelligence is not reachable from this deployment. The feeds keep the content they already have.',
          },
        ),
      };
    case 'upToDate':
      return {
        iconType: 'check',
        iconColor: 'success',
        title: i18n.translate('wazuhCheckUpdates.ctiFeed.sync.upToDateTitle', {
          defaultMessage: 'All feeds are up to date',
        }),
      };
    case 'syncing':
      return {
        iconType: 'refresh',
        iconColor: 'primary',
        title: i18n.translate('wazuhCheckUpdates.ctiFeed.sync.syncingTitle', {
          defaultMessage: 'Syncing new content',
        }),
      };
    case 'retryPending':
      return {
        iconType: 'alert',
        iconColor: 'warning',
        title: i18n.translate(
          'wazuhCheckUpdates.ctiFeed.sync.retryPendingTitle',
          { defaultMessage: 'Some sync steps are waiting to be retried' },
        ),
      };
    case 'pending':
      return {
        iconType: 'clock',
        iconColor: 'primary',
        title: i18n.translate('wazuhCheckUpdates.ctiFeed.sync.pendingTitle', {
          defaultMessage: 'New content is available',
        }),
      };
    case 'failed':
      return {
        iconType: 'alert',
        iconColor: 'danger',
        title: i18n.translate('wazuhCheckUpdates.ctiFeed.sync.failedTitle', {
          defaultMessage: 'Some feeds could not sync',
        }),
      };
    case 'empty':
      return {
        iconType: 'empty',
        iconColor: 'subdued',
        title: i18n.translate('wazuhCheckUpdates.ctiFeed.sync.emptyTitle', {
          defaultMessage: 'No feed content yet',
        }),
      };
    default:
      return {
        iconType: 'questionInCircle',
        iconColor: 'subdued',
        title: i18n.translate('wazuhCheckUpdates.ctiFeed.sync.unknownTitle', {
          defaultMessage: 'Sync state unknown',
        }),
      };
  }
}

const renderLastUpdated = (time: string) =>
  i18n.translate('wazuhCheckUpdates.ctiFeed.sync.lastUpdated', {
    defaultMessage: 'Last updated: {time}',
    values: { time },
  });

/**
 * How far a syncing feed is. While the new content is prepared (`local_offset` 0, e.g.
 * a plan change downloading a snapshot), caught up with the remote content but still
 * running (the indexer is applying what it downloaded), or with no known remote
 * offset, there is no meaningful percentage: the bar is indeterminate instead of one
 * stuck at 0% or full and not moving.
 */
const SyncProgress: React.FC<{
  state: Extract<ConsumerSyncState, { kind: 'syncing' }>;
}> = ({ state }) => {
  const stage = getSyncProgressStage(state);
  if (stage === 'syncing' && state.progress !== null) {
    // Floor, so a feed that is still behind never reads as 100%.
    const percent = Math.floor(state.progress * 100);
    return (
      <EuiProgress
        value={percent}
        max={100}
        size='s'
        color='primary'
        valueText={i18n.translate('wazuhCheckUpdates.ctiFeed.sync.progress', {
          defaultMessage: '{percent}% synced',
          values: { percent },
        })}
        data-test-subj='ctiFeedSyncProgress'
      />
    );
  }
  return (
    <>
      <EuiText
        size='xs'
        color='subdued'
        textAlign='right'
        data-test-subj='ctiFeedSyncProgressCaption'
      >
        {stage === 'preparing'
          ? i18n.translate('wazuhCheckUpdates.ctiFeed.sync.preparing', {
              defaultMessage: 'Preparing the new content',
            })
          : stage === 'downloading'
          ? i18n.translate('wazuhCheckUpdates.ctiFeed.sync.downloading', {
              defaultMessage: 'Downloading content',
            })
          : i18n.translate('wazuhCheckUpdates.ctiFeed.sync.finishing', {
              defaultMessage: 'Finishing the sync',
            })}
      </EuiText>
      <EuiProgress
        size='s'
        color='primary'
        data-test-subj='ctiFeedSyncProgress'
      />
    </>
  );
};

const FeedRow: React.FC<{
  consumer: CtiConsumer;
  onOpen: () => void;
  contentCounts: FeedContentCounts | null;
  contentLoading: boolean;
}> = ({ consumer, onOpen, contentCounts, contentLoading }) => {
  const metadata = getFeedMetadata(consumer);
  const state = getConsumerSyncState(consumer);

  // The clickable part opens the details; the content line sits outside it, as its
  // links cannot go inside a button.
  return (
    <EuiPanel
      color='subdued'
      hasShadow={false}
      paddingSize='none'
      className='ctiFeed__feedRow'
      data-test-subj='ctiFeedSyncRowContainer'
    >
      <EuiPanel
        color='transparent'
        hasShadow={false}
        paddingSize='m'
        onClick={onOpen}
        aria-haspopup='dialog'
        className='ctiFeed__feedRowButton'
        data-test-subj='ctiFeedSyncRow'
      >
        <EuiFlexGroup gutterSize='m' alignItems='center' responsive={false}>
          <EuiFlexItem grow={false}>
            <span className='ctiFeed__feedIcon'>
              <EuiIcon type={metadata.iconType} aria-hidden />
            </span>
          </EuiFlexItem>
          <EuiFlexItem style={{ minWidth: 0 }}>
            <EuiText size='s'>
              <strong>{metadata.label}</strong>
            </EuiText>
            <EuiText size='xs' color='subdued'>
              {metadata.description}
            </EuiText>
            <EuiText size='xs' color='subdued' data-test-subj='ctiFeedCatalog'>
              {getFeedCatalogLabel(consumer)}
            </EuiText>
          </EuiFlexItem>
          <EuiFlexItem grow={false}>
            <EuiFlexGroup
              direction='column'
              alignItems='flexEnd'
              gutterSize='xs'
              responsive={false}
            >
              <EuiFlexItem grow={false}>
                <FeedSyncBadge state={state} />
              </EuiFlexItem>
              <EuiFlexItem grow={false}>
                <CtiTimestamp
                  timestamp={consumer.updated_at}
                  renderText={renderLastUpdated}
                  dataTestSubj='ctiFeedUpdatedAt'
                />
              </EuiFlexItem>
            </EuiFlexGroup>
          </EuiFlexItem>
          <EuiFlexItem grow={false}>
            <EuiIcon type='arrowRight' color='subdued' aria-hidden />
          </EuiFlexItem>
        </EuiFlexGroup>
      </EuiPanel>
      {/* One line under the row, so it keeps its height whatever the state: the sync
          progress while syncing (the counts are about to change), otherwise what
          the feed delivered. */}
      {state.kind === 'syncing' || hasFeedContent(consumer.type) ? (
        <div className='ctiFeed__feedRowFooter'>
          {state.kind === 'syncing' ? (
            <SyncProgress state={state} />
          ) : (
            <FeedContentLine
              feedType={consumer.type}
              counts={contentCounts}
              loading={contentLoading}
            />
          )}
        </div>
      ) : null}
    </EuiPanel>
  );
};

export interface FeedSyncPanelProps {
  consumers: CtiConsumer[];
  summary: FeedSyncSummary;
  loading: boolean;
  /** A read is in flight: the refresh button waits for it. */
  refreshing: boolean;
  error: string | null;
  /** Reads the sync state again, from the refresh button or after an error. */
  onRefresh: () => void;
  /** Called after an update check is requested from a feed's details. */
  onUpdateRequested: () => void | Promise<void>;
  /** A feed is syncing, or an update is known to be running. */
  updateInProgress?: boolean;
  /** An update is known to be running (see `CheckForUpdatesButton`). */
  onUpdateRunning?: () => void;
  /** The last update check ended without the indexer recording it. */
  checkNotRecorded?: boolean;
  /**
   * The indexer does not fetch new content from Wazuh CTI on a schedule, as on
   * offline installations: the feeds change only when an update is requested.
   */
  scheduledSyncDisabled?: boolean;
  /** What each feed has delivered, shown in its row. */
  contentCounts?: FeedContentCounts | null;
  contentLoading?: boolean;
  /**
   * The plan changed and the feeds still hold the content of the previous one: the
   * summary says the new content is coming instead of "up to date".
   */
  planChangePending?: boolean;
  /** Name of the plan the deployment is on, for the plan change summary. */
  planName?: string;
  /** Whether that plan is the public one: the change then goes back to the Open Feed. */
  planIsPublic?: boolean;
}

export const FeedSyncPanel: React.FC<FeedSyncPanelProps> = ({
  consumers,
  summary,
  loading,
  refreshing,
  error,
  onRefresh,
  onUpdateRequested,
  updateInProgress,
  onUpdateRunning,
  checkNotRecorded = false,
  scheduledSyncDisabled = false,
  contentCounts = null,
  contentLoading = false,
  planChangePending = false,
  planName,
  planIsPublic = false,
}) => {
  // Feeds that read as done or idle, while a change is still to come.
  const settled = summary === 'upToDate' || summary === 'pending';
  // A pending plan change leads: the feeds are not up to date with the plan. Then an
  // update known to be running, until a feed shows it (or something failed).
  // A check that never reached Wazuh CTI must not read as "up to date".
  const panelSummary: PanelSummary =
    planChangePending && settled
      ? 'planChangePending'
      : updateInProgress && settled
      ? 'checking'
      : checkNotRecorded && summary === 'upToDate'
      ? 'notReached'
      : summary;
  const view = getSummaryView(panelSummary, planName);
  const [selectedFeedKey, setSelectedFeedKey] = useState<string | null>(null);
  // Looked up on every render so the details follow the latest read.
  const selectedFeed = selectedFeedKey
    ? consumers.find(consumer => getFeedKey(consumer) === selectedFeedKey)
    : undefined;

  // A feed that stops being reported closes its details for good, instead of
  // reopening them if a later read brings it back.
  useEffect(() => {
    if (selectedFeedKey && !selectedFeed) {
      setSelectedFeedKey(null);
    }
  }, [selectedFeedKey, selectedFeed]);

  return (
    <EuiPanel
      hasBorder
      paddingSize='l'
      className='ctiFeed__panel'
      data-test-subj='ctiFeedSyncPanel'
    >
      <EuiFlexGroup
        justifyContent='spaceBetween'
        alignItems='flexStart'
        responsive={false}
      >
        <EuiFlexItem>
          <EuiFlexGroup gutterSize='s' alignItems='center' responsive={false}>
            <EuiFlexItem grow={false}>
              <EuiTitle size='xs'>
                <h2>
                  {i18n.translate('wazuhCheckUpdates.ctiFeed.sync.title', {
                    defaultMessage: 'Feed sync',
                  })}
                </h2>
              </EuiTitle>
            </EuiFlexItem>
            {scheduledSyncDisabled ? (
              <EuiFlexItem grow={false}>
                <EuiToolTip
                  position='right'
                  content={i18n.translate(
                    'wazuhCheckUpdates.ctiFeed.sync.scheduledSyncDisabled',
                    {
                      defaultMessage:
                        'Scheduled synchronization is disabled in the indexer: the feeds get new content only when an update is requested.',
                    },
                  )}
                >
                  <EuiBadge
                    color='hollow'
                    iconType='pause'
                    tabIndex={0}
                    data-test-subj='ctiFeedScheduledSyncDisabled'
                  >
                    {i18n.translate(
                      'wazuhCheckUpdates.ctiFeed.sync.scheduledSyncOff',
                      { defaultMessage: 'Scheduled sync off' },
                    )}
                  </EuiBadge>
                </EuiToolTip>
              </EuiFlexItem>
            ) : null}
          </EuiFlexGroup>
          <EuiText size='s' color='subdued'>
            {i18n.translate('wazuhCheckUpdates.ctiFeed.sync.description', {
              defaultMessage:
                'The sync state of each feed and the content it delivered to this deployment.',
            })}
          </EuiText>
        </EuiFlexItem>
        <EuiFlexItem grow={false}>
          <EuiButtonIcon
            iconType='refresh'
            onClick={onRefresh}
            isDisabled={refreshing}
            aria-label={i18n.translate(
              'wazuhCheckUpdates.ctiFeed.sync.refreshAriaLabel',
              { defaultMessage: 'Refresh feed sync state' },
            )}
            data-test-subj='ctiFeedSyncRefresh'
          />
        </EuiFlexItem>
      </EuiFlexGroup>
      <EuiSpacer size='m' />
      {loading ? (
        <EuiLoadingContent lines={5} data-test-subj='ctiFeedSyncLoading' />
      ) : error ? (
        <EuiCallOut
          color='danger'
          iconType='alert'
          title={i18n.translate('wazuhCheckUpdates.ctiFeed.sync.errorTitle', {
            defaultMessage: 'Could not read the feed sync state',
          })}
          data-test-subj='ctiFeedSyncError'
        >
          <p>{error}</p>
          <EuiButton
            color='danger'
            size='s'
            iconType='refresh'
            onClick={onRefresh}
          >
            {i18n.translate('wazuhCheckUpdates.ctiFeed.sync.retryButton', {
              defaultMessage: 'Retry',
            })}
          </EuiButton>
        </EuiCallOut>
      ) : (
        <>
          <EuiFlexGroup
            gutterSize='m'
            alignItems='center'
            responsive={false}
            data-test-subj='ctiFeedSyncSummary'
          >
            <EuiFlexItem grow={false}>
              {panelSummary === 'syncing' || panelSummary === 'checking' ? (
                <EuiLoadingSpinner size='m' />
              ) : (
                <EuiIcon
                  type={view.iconType}
                  color={view.iconColor}
                  size='m'
                  aria-hidden
                />
              )}
            </EuiFlexItem>
            <EuiFlexItem>
              <h3
                className='ctiFeed__syncSummaryTitle'
                data-test-subj='ctiFeedSyncSummaryTitle'
              >
                {view.title}
              </h3>
              {view.description ? (
                <EuiText
                  size='xs'
                  color='subdued'
                  data-test-subj='ctiFeedSyncSummaryDescription'
                >
                  <p>{view.description}</p>
                </EuiText>
              ) : null}
            </EuiFlexItem>
          </EuiFlexGroup>
          {panelSummary === 'planChangePending' ? (
            <>
              <EuiSpacer size='s' />
              <EuiText
                size='s'
                color='subdued'
                data-test-subj='ctiFeedSyncPlanChangePending'
              >
                {planIsPublic
                  ? i18n.translate(
                      'wazuhCheckUpdates.ctiFeed.sync.planChangePendingToOpenDescription',
                      {
                        defaultMessage:
                          'This deployment now has the Open Feed. It switches at the next sync, which can take several minutes. Until then, the lists below still show the Professional Feed, and the content already delivered stays available.',
                      },
                    )
                  : i18n.translate(
                      'wazuhCheckUpdates.ctiFeed.sync.planChangePendingDescription',
                      {
                        defaultMessage:
                          'This deployment now has the Professional Feed. It switches at the next sync, which can take several minutes. Until then, the lists below still show the Open Feed, and the content already delivered stays available.',
                      },
                    )}
              </EuiText>
            </>
          ) : null}
          {consumers.length > 0 ? (
            <>
              <EuiSpacer size='l' />
              <RedirectAppLinks application={getCore().application}>
                <EuiFlexGroup direction='column' gutterSize='s'>
                  {sortFeeds(consumers).map(consumer => (
                    <EuiFlexItem key={getFeedKey(consumer)}>
                      <FeedRow
                        consumer={consumer}
                        onOpen={() => setSelectedFeedKey(getFeedKey(consumer))}
                        contentCounts={contentCounts}
                        contentLoading={contentLoading}
                      />
                    </EuiFlexItem>
                  ))}
                </EuiFlexGroup>
              </RedirectAppLinks>
            </>
          ) : null}
        </>
      )}
      {selectedFeed ? (
        <FeedDetailsFlyout
          consumer={selectedFeed}
          onClose={() => setSelectedFeedKey(null)}
          onUpdateRequested={onUpdateRequested}
          updateInProgress={updateInProgress ?? summary === 'syncing'}
          onUpdateRunning={onUpdateRunning}
        />
      ) : null}
    </EuiPanel>
  );
};
