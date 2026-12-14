import React from 'react';
import { i18n } from '@osd/i18n';
import { FormattedMessage } from '@osd/i18n/react';
import {
  EuiButtonEmpty,
  EuiButtonIcon,
  EuiCallOut,
  EuiCopy,
  EuiDescriptionList,
  EuiFlexGroup,
  EuiFlexItem,
  EuiFlyout,
  EuiFlyoutBody,
  EuiFlyoutFooter,
  EuiFlyoutHeader,
  EuiIcon,
  EuiLink,
  EuiProgress,
  EuiSpacer,
  EuiText,
  EuiTitle,
} from '@elastic/eui';
import type { CtiConsumer } from '../../../common/cti-consumers';
import { CTI_TROUBLESHOOTING_DOCS_PATH } from '../../../common/constants';
import { getWazuhCore } from '../../plugin-services';
import { isHttpsUrl } from '../../../common/cti-verification-links';
import {
  ConsumerSyncState,
  formatSyncPhases,
  getConsumerSyncState,
  getSyncProgress,
  getSyncProgressStage,
} from '../../services/cti-consumer-sync-state';
import { formatCtiTimestamp } from '../../services/cti-timestamp';
import { getFeedMetadata } from './feed-metadata';
import { FeedSyncBadge } from './feed-sync-badge';
import { CtiTimestamp } from './cti-timestamp';
import { CheckForUpdatesButton } from './check-for-updates-button';
import { formatCtiNumber } from '../../services/cti-number-format';

const TITLE_ID = 'ctiFeedDetailsFlyoutTitle';

interface StateExplanation {
  color: 'success' | 'primary' | 'warning' | 'danger';
  iconType: string;
  title: string;
  body: React.ReactNode;
}

function getStateExplanation(
  consumer: CtiConsumer,
  state: ConsumerSyncState,
  behind: number,
): StateExplanation {
  switch (state.kind) {
    case 'upToDate':
      return {
        color: 'success',
        iconType: 'checkInCircleFilled',
        title: i18n.translate(
          'wazuhCheckUpdates.ctiFeed.details.state.upToDateTitle',
          { defaultMessage: 'This feed is up to date' },
        ),
        body: i18n.translate(
          'wazuhCheckUpdates.ctiFeed.details.state.upToDateBody',
          {
            defaultMessage:
              'Every change published to the feed is synced to this deployment.',
          },
        ),
      };
    case 'pending':
      return {
        color: 'primary',
        iconType: 'clock',
        title: i18n.translate(
          'wazuhCheckUpdates.ctiFeed.details.state.pendingTitle',
          { defaultMessage: 'New content is available' },
        ),
        body: i18n.translate(
          'wazuhCheckUpdates.ctiFeed.details.state.pendingBody',
          {
            defaultMessage:
              'The feed has {count, plural, one {# change} other {# changes}} this deployment does not have yet. The next sync brings {count, plural, one {it} other {them}} in, or use Check for updates to sync now.',
            values: { count: behind },
          },
        ),
      };
    case 'syncing':
      return {
        color: 'primary',
        iconType: 'refresh',
        title: i18n.translate(
          'wazuhCheckUpdates.ctiFeed.details.state.syncingTitle',
          { defaultMessage: 'Syncing new content' },
        ),
        body: i18n.translate(
          'wazuhCheckUpdates.ctiFeed.details.state.syncingBody',
          {
            defaultMessage:
              'The indexer is downloading changes from this feed. Detection keeps using the current content until the sync finishes. This page follows its progress.',
          },
        ),
      };
    case 'retryPending':
      return {
        color: 'warning',
        iconType: 'alert',
        title: i18n.translate(
          'wazuhCheckUpdates.ctiFeed.details.state.retryPendingTitle',
          { defaultMessage: 'Some sync steps are waiting to be retried' },
        ),
        body: i18n.translate(
          'wazuhCheckUpdates.ctiFeed.details.state.retryPendingBody',
          {
            defaultMessage:
              'The content of this feed is downloaded, but the last sync left {count, plural, one {a step} other {steps}} to finish: {phases}. Until then, detection may not use all of it. The next sync retries {count, plural, one {it} other {them}}, or use Check for updates to retry now. If it keeps failing, search the indexer logs for the consumer {name}.',
            values: {
              phases: formatSyncPhases(state.phases),
              count: state.phases.length,
              name: consumer.name,
            },
          },
        ),
      };
    case 'failed':
      return {
        color: 'danger',
        iconType: 'alert',
        title: i18n.translate(
          'wazuhCheckUpdates.ctiFeed.details.state.failedTitle',
          { defaultMessage: 'The last sync failed' },
        ),
        body: (
          <FormattedMessage
            id='wazuhCheckUpdates.ctiFeed.details.state.failedBody'
            defaultMessage='Detection keeps using the content already synced. Use Check for updates to try again. If it keeps failing, search the indexer logs for the consumer {name} and check the {troubleshootingLink}.'
            values={{
              name: consumer.name,
              troubleshootingLink: (
                <EuiLink
                  href={getWazuhCore().utils.webDocumentationLink(
                    CTI_TROUBLESHOOTING_DOCS_PATH,
                  )}
                  target='_blank'
                  rel='noopener noreferrer'
                  external
                  data-test-subj='ctiFeedDetailsTroubleshootingLink'
                >
                  <FormattedMessage
                    id='wazuhCheckUpdates.ctiFeed.details.state.troubleshootingLink'
                    defaultMessage='troubleshooting guide'
                  />
                </EuiLink>
              ),
            }}
          />
        ),
      };
    default:
      return {
        color: 'warning',
        iconType: 'questionInCircle',
        title: i18n.translate(
          'wazuhCheckUpdates.ctiFeed.details.state.unknownTitle',
          { defaultMessage: 'Sync state unknown' },
        ),
        body: i18n.translate(
          'wazuhCheckUpdates.ctiFeed.details.state.unknownBody',
          {
            defaultMessage:
              'The indexer reports the status "{status}", which this page does not recognize.',
            values: { status: state.rawStatus },
          },
        ),
      };
  }
}

/**
 * A bar with no percentage. `EuiProgress` drops its label when it has no value, so the
 * label goes above it, where the label of a determinate bar shows.
 */
const IndeterminateProgress: React.FC<{ label: string }> = ({ label }) => (
  <>
    <EuiText size='xs' data-test-subj='ctiFeedDetailsProgressLabel'>
      {label}
    </EuiText>
    <EuiSpacer size='xs' />
    <EuiProgress
      size='m'
      color='primary'
      data-test-subj='ctiFeedDetailsProgress'
    />
  </>
);

/**
 * How far the feed is. A syncing feed shows the same stage as its row in Feed sync
 * (`getSyncProgressStage`): while there is no meaningful percentage the bar is
 * indeterminate and a caption says why.
 */
const SyncProgress: React.FC<{
  consumer: CtiConsumer;
  state: ConsumerSyncState;
  behind: number;
}> = ({ consumer, state, behind }) => {
  const progress = getSyncProgress(consumer);
  const stage = state.kind === 'syncing' ? getSyncProgressStage(state) : null;

  // No content of the new data source is live yet: the offsets say nothing until it is.
  if (stage === 'preparing') {
    return (
      <>
        <IndeterminateProgress
          label={i18n.translate(
            'wazuhCheckUpdates.ctiFeed.details.progress.preparing',
            { defaultMessage: 'Preparing the new content' },
          )}
        />
        <EuiSpacer size='xs' />
        <EuiText
          size='xs'
          color='subdued'
          data-test-subj='ctiFeedDetailsPreparing'
        >
          {i18n.translate(
            'wazuhCheckUpdates.ctiFeed.details.progress.preparingHint',
            {
              defaultMessage:
                'The new content goes live once it is ready, then the remaining changes sync.',
            },
          )}
        </EuiText>
      </>
    );
  }

  // The remote offset is unknown while the sync runs: there is no percentage yet.
  if (stage === 'downloading') {
    return (
      <IndeterminateProgress
        label={i18n.translate(
          'wazuhCheckUpdates.ctiFeed.details.progress.downloading',
          { defaultMessage: 'Downloading content' },
        )}
      />
    );
  }

  if (progress === null) {
    return (
      <EuiText
        size='s'
        color='subdued'
        data-test-subj='ctiFeedDetailsNoContent'
      >
        {i18n.translate('wazuhCheckUpdates.ctiFeed.details.progress.empty', {
          defaultMessage: 'The feed has not published any content yet.',
        })}
      </EuiText>
    );
  }

  const label = i18n.translate(
    'wazuhCheckUpdates.ctiFeed.details.progress.label',
    {
      defaultMessage: '{synced} of {total} changes synced',
      values: {
        synced: formatCtiNumber(consumer.local_offset),
        total: formatCtiNumber(consumer.remote_offset),
      },
    },
  );

  // Every change is downloaded but the sync still runs: a full bar would read as done.
  if (stage === 'finishing') {
    return (
      <>
        <IndeterminateProgress label={label} />
        <EuiSpacer size='xs' />
        <EuiText
          size='xs'
          color='subdued'
          data-test-subj='ctiFeedDetailsBehind'
        >
          {i18n.translate(
            'wazuhCheckUpdates.ctiFeed.details.progress.finishing',
            { defaultMessage: 'Finishing the sync' },
          )}
        </EuiText>
      </>
    );
  }

  // Floor, so a feed that is still behind never reads as 100%.
  const percent = Math.floor(progress * 100);

  return (
    <>
      <EuiProgress
        value={percent}
        max={100}
        size='m'
        color={state.kind === 'upToDate' ? 'success' : 'primary'}
        label={label}
        valueText={`${percent}%`}
        data-test-subj='ctiFeedDetailsProgress'
      />
      <EuiSpacer size='xs' />
      <EuiText size='xs' color='subdued' data-test-subj='ctiFeedDetailsBehind'>
        {behind > 0
          ? i18n.translate(
              'wazuhCheckUpdates.ctiFeed.details.progress.behind',
              {
                defaultMessage:
                  '{count, plural, one {# change} other {# changes}} behind the feed',
                values: { count: behind },
              },
            )
          : i18n.translate(
              'wazuhCheckUpdates.ctiFeed.details.progress.caughtUp',
              { defaultMessage: 'Nothing left to sync' },
            )}
      </EuiText>
    </>
  );
};

/** Lets `cti:catalog:consumer:…` identifiers wrap after a colon, not mid-word. */
const ColonSeparatedId: React.FC<{ value: string }> = ({ value }) => (
  <>
    {value.split(':').map((part, index) => (
      <React.Fragment key={index}>
        {index > 0 ? (
          <>
            :<wbr />
          </>
        ) : null}
        {part}
      </React.Fragment>
    ))}
  </>
);

const COPY_RESOURCE_LABEL = i18n.translate(
  'wazuhCheckUpdates.ctiFeed.details.fields.resourceCopy',
  { defaultMessage: 'Copy resource URL' },
);

const ResourceValue: React.FC<{ resource: string }> = ({ resource }) => (
  <EuiFlexGroup gutterSize='xs' alignItems='center' responsive={false}>
    <EuiFlexItem style={{ minWidth: 0 }}>
      {/* The resource comes from the consumers index: link it only when https. */}
      {isHttpsUrl(resource) ? (
        <EuiLink
          href={resource}
          target='_blank'
          rel='noopener noreferrer'
          title={resource}
          className='eui-textTruncate'
          data-test-subj='ctiFeedDetailsResource'
        >
          {resource}
        </EuiLink>
      ) : (
        <span
          title={resource}
          className='eui-textTruncate'
          data-test-subj='ctiFeedDetailsResource'
        >
          {resource}
        </span>
      )}
    </EuiFlexItem>
    <EuiFlexItem grow={false}>
      <EuiCopy textToCopy={resource} beforeMessage={COPY_RESOURCE_LABEL}>
        {copy => (
          <EuiButtonIcon
            iconType='copyClipboard'
            size='xs'
            onClick={copy}
            aria-label={COPY_RESOURCE_LABEL}
          />
        )}
      </EuiCopy>
    </EuiFlexItem>
  </EuiFlexGroup>
);

function getDetailItems(consumer: CtiConsumer) {
  return [
    {
      title: i18n.translate('wazuhCheckUpdates.ctiFeed.details.fields.name', {
        defaultMessage: 'Consumer',
      }),
      description: consumer.name,
    },
    {
      title: i18n.translate(
        'wazuhCheckUpdates.ctiFeed.details.fields.context',
        { defaultMessage: 'Context' },
      ),
      description: consumer.context,
    },
    {
      title: i18n.translate('wazuhCheckUpdates.ctiFeed.details.fields.type', {
        defaultMessage: 'Type',
      }),
      description: <ColonSeparatedId value={consumer.type} />,
    },
    {
      title: i18n.translate('wazuhCheckUpdates.ctiFeed.details.fields.access', {
        defaultMessage: 'Access',
      }),
      description: consumer.is_public
        ? i18n.translate(
            'wazuhCheckUpdates.ctiFeed.details.fields.accessPublic',
            { defaultMessage: 'Open' },
          )
        : i18n.translate(
            'wazuhCheckUpdates.ctiFeed.details.fields.accessPrivate',
            { defaultMessage: 'Professional' },
          ),
    },
    {
      title: i18n.translate('wazuhCheckUpdates.ctiFeed.details.fields.status', {
        defaultMessage: 'Indexer status',
      }),
      description: consumer.status || '-',
    },
    {
      title: i18n.translate(
        'wazuhCheckUpdates.ctiFeed.details.fields.updatedAt',
        { defaultMessage: 'Last updated' },
      ),
      description: formatCtiTimestamp(consumer.updated_at),
    },
    {
      title: i18n.translate(
        'wazuhCheckUpdates.ctiFeed.details.fields.localOffset',
        { defaultMessage: 'Local offset' },
      ),
      description: formatCtiNumber(consumer.local_offset),
    },
    {
      title: i18n.translate(
        'wazuhCheckUpdates.ctiFeed.details.fields.remoteOffset',
        { defaultMessage: 'Remote offset' },
      ),
      description: formatCtiNumber(consumer.remote_offset),
    },
    {
      title: i18n.translate(
        'wazuhCheckUpdates.ctiFeed.details.fields.resource',
        { defaultMessage: 'Resource' },
      ),
      description: consumer.resource ? (
        <ResourceValue resource={consumer.resource} />
      ) : (
        '-'
      ),
    },
  ];
}

export interface FeedDetailsFlyoutProps {
  consumer: CtiConsumer;
  onClose: () => void;
  onUpdateRequested: () => void | Promise<void>;
  /** Some feed is syncing, or an update is known to be running: Check for updates waits. */
  updateInProgress?: boolean;
  /** An update is known to be running (see `CheckForUpdatesButton`). */
  onUpdateRunning?: () => void;
}

export const FeedDetailsFlyout: React.FC<FeedDetailsFlyoutProps> = ({
  consumer,
  onClose,
  onUpdateRequested,
  updateInProgress = false,
  onUpdateRunning,
}) => {
  const metadata = getFeedMetadata(consumer);
  const state = getConsumerSyncState(consumer);
  const behind = Math.max(0, consumer.remote_offset - consumer.local_offset);
  const explanation = getStateExplanation(consumer, state, behind);

  return (
    <EuiFlyout
      onClose={onClose}
      size='s'
      ownFocus
      aria-labelledby={TITLE_ID}
      data-test-subj='ctiFeedDetailsFlyout'
    >
      <EuiFlyoutHeader hasBorder>
        <EuiFlexGroup gutterSize='m' alignItems='center' responsive={false}>
          <EuiFlexItem grow={false}>
            <span className='ctiFeed__feedIcon ctiFeed__feedIcon--large'>
              <EuiIcon type={metadata.iconType} size='l' aria-hidden />
            </span>
          </EuiFlexItem>
          <EuiFlexItem style={{ minWidth: 0 }}>
            <EuiTitle size='s'>
              <h2 id={TITLE_ID}>{metadata.label}</h2>
            </EuiTitle>
            <EuiText size='s' color='subdued'>
              {metadata.description}
            </EuiText>
          </EuiFlexItem>
        </EuiFlexGroup>
        <EuiSpacer size='m' />
        <EuiFlexGroup gutterSize='s' alignItems='center' responsive={false}>
          <EuiFlexItem grow={false}>
            <FeedSyncBadge state={state} dataTestSubj='ctiFeedDetailsBadge' />
          </EuiFlexItem>
          <EuiFlexItem grow={false}>
            <CtiTimestamp
              timestamp={consumer.updated_at}
              renderText={time =>
                i18n.translate(
                  'wazuhCheckUpdates.ctiFeed.details.lastUpdated',
                  {
                    defaultMessage: 'Last updated: {time}',
                    values: { time },
                  },
                )
              }
              dataTestSubj='ctiFeedDetailsUpdatedAt'
            />
          </EuiFlexItem>
        </EuiFlexGroup>
      </EuiFlyoutHeader>
      <EuiFlyoutBody>
        <EuiCallOut
          size='s'
          color={explanation.color}
          iconType={explanation.iconType}
          title={explanation.title}
          data-test-subj='ctiFeedDetailsState'
        >
          <p>{explanation.body}</p>
        </EuiCallOut>
        <EuiSpacer size='l' />
        <EuiTitle size='xs'>
          <h3>
            {i18n.translate(
              'wazuhCheckUpdates.ctiFeed.details.progress.title',
              {
                defaultMessage: 'Sync progress',
              },
            )}
          </h3>
        </EuiTitle>
        <EuiSpacer size='s' />
        <SyncProgress consumer={consumer} state={state} behind={behind} />
        <EuiSpacer size='l' />
        <EuiTitle size='xs'>
          <h3>
            {i18n.translate('wazuhCheckUpdates.ctiFeed.details.fields.title', {
              defaultMessage: 'Consumer details',
            })}
          </h3>
        </EuiTitle>
        <EuiSpacer size='s' />
        <EuiDescriptionList
          type='column'
          compressed
          className='ctiFeed__details'
          listItems={getDetailItems(consumer)}
          data-test-subj='ctiFeedDetailsFields'
        />
      </EuiFlyoutBody>
      <EuiFlyoutFooter>
        <EuiFlexGroup
          justifyContent='spaceBetween'
          alignItems='center'
          responsive={false}
        >
          <EuiFlexItem grow={false}>
            <EuiButtonEmpty
              iconType='cross'
              flush='left'
              onClick={onClose}
              data-test-subj='ctiFeedDetailsClose'
            >
              {i18n.translate('wazuhCheckUpdates.ctiFeed.details.close', {
                defaultMessage: 'Close',
              })}
            </EuiButtonEmpty>
          </EuiFlexItem>
          <EuiFlexItem grow={false}>
            <CheckForUpdatesButton
              fill
              onRequested={onUpdateRequested}
              updateInProgress={updateInProgress}
              onUpdateRunning={onUpdateRunning}
              dataTestSubj='ctiFeedDetailsCheckForUpdatesButton'
            />
          </EuiFlexItem>
        </EuiFlexGroup>
      </EuiFlyoutFooter>
    </EuiFlyout>
  );
};
