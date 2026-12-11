import React from 'react';
import { i18n } from '@osd/i18n';
import {
  EuiButton,
  EuiFlexGroup,
  EuiFlexItem,
  EuiHealth,
  EuiIcon,
  EuiLink,
  EuiLoadingContent,
  EuiPanel,
  EuiSpacer,
  EuiText,
  EuiTitle,
  EuiToolTip,
} from '@elastic/eui';
import {
  ctiConsolePaths,
  statusCodes,
  WAZUH_CTI_CONSOLE_HREF,
} from '../../../common/constants';
import {
  CtiSubscriptionPlan,
  isCtiSubscriptionUnreachable,
} from '../../../common/cti-registration-status-api';
import { ctiFlowState } from '../../services/cti-flow-state';
import {
  formatCtiDate,
  formatCtiTimestamp,
} from '../../services/cti-timestamp';
import { ISubscriptionResponse } from '../../services/types';
import { useCtiRegistrationPermission } from '../../shared-components/cti-registration/hooks/use-cti-registration-permission';
import { SubscriptionDetails } from './subscription-details';
import { RegistrationOptions } from './registration-options';
import { FeedPlan, PlanCards } from './plan-cards';

/**
 * `unreachable`: no registration is known and Wazuh CTI can't be reached, so whether
 * the environment is registered can't be read (for example, without Internet access).
 */
type SubscriptionState =
  | 'registered'
  | 'pending'
  | 'failed'
  | 'unreachable'
  | 'notRegistered';

type Tone = 'success' | 'warning' | 'danger' | 'primary';

interface SubscriptionView {
  tone: Tone;
  iconType: string;
  title: string;
  status: string;
  description: string;
  /** Opens the registration flow; a registered environment has none. */
  action?: string;
  fillAction: boolean;
  /** The Open and Professional plan cards, for a registered or an unregistered environment. */
  showPlanCards: boolean;
}

export function getSubscriptionState(
  statusCTI: ISubscriptionResponse,
  deviceFlowActive: boolean,
  ctiUnreachable = false,
): SubscriptionState {
  if (statusCTI.status === statusCodes.SUCCESS) {
    return 'registered';
  }
  if (statusCTI.status === statusCodes.REGISTRATION_FAILED) {
    return 'failed';
  }
  if (deviceFlowActive) {
    return 'pending';
  }
  return ctiUnreachable ? 'unreachable' : 'notRegistered';
}

const OPEN_FEED_TITLE = i18n.translate(
  'wazuhCheckUpdates.ctiFeed.subscription.openFeedTitle',
  { defaultMessage: 'Open feed' },
);

function getSubscriptionView(
  state: SubscriptionState,
  plan: CtiSubscriptionPlan | undefined,
): SubscriptionView {
  switch (state) {
    case 'registered':
      return {
        tone: 'success',
        iconType: 'checkInCircleFilled',
        title: plan?.name
          ? i18n.translate(
              'wazuhCheckUpdates.ctiFeed.subscription.registeredPlanTitle',
              {
                defaultMessage: '{planName} feed',
                values: { planName: plan.name },
              },
            )
          : i18n.translate(
              'wazuhCheckUpdates.ctiFeed.subscription.registeredTitle',
              { defaultMessage: 'Wazuh CTI subscription' },
            ),
        status: i18n.translate(
          'wazuhCheckUpdates.ctiFeed.subscription.registeredStatus',
          { defaultMessage: 'Registered' },
        ),
        // A public plan is the Open feed: suggest upgrading to the Professional one.
        description: plan?.is_public
          ? i18n.translate(
              'wazuhCheckUpdates.ctiFeed.subscription.registeredOpenDescription',
              {
                defaultMessage:
                  'This environment is registered with Wazuh Cyber Threat Intelligence and receives the Open feed. Upgrade it to the Professional feed from the Wazuh Console to get new vulnerabilities, IOCs and rules faster.',
              },
            )
          : plan?.name
          ? i18n.translate(
              'wazuhCheckUpdates.ctiFeed.subscription.registeredDescription',
              {
                defaultMessage: 'This environment is on the {planName} feed.',
                values: { planName: plan.name },
              },
            )
          : i18n.translate(
              'wazuhCheckUpdates.ctiFeed.subscription.registeredNoPlanDescription',
              {
                defaultMessage:
                  'This environment is registered with Wazuh Cyber Threat Intelligence.',
              },
            ),
        fillAction: false,
        showPlanCards: true,
      };
    case 'pending':
      return {
        tone: 'warning',
        iconType: 'clock',
        title: i18n.translate(
          'wazuhCheckUpdates.ctiFeed.subscription.pendingTitle',
          { defaultMessage: 'Activation pending' },
        ),
        status: i18n.translate(
          'wazuhCheckUpdates.ctiFeed.subscription.pendingStatus',
          { defaultMessage: 'Waiting for activation' },
        ),
        description: i18n.translate(
          'wazuhCheckUpdates.ctiFeed.subscription.pendingDescription',
          {
            defaultMessage:
              'Finish the activation in the Wazuh Console with your user code. This page updates once it completes.',
          },
        ),
        action: i18n.translate(
          'wazuhCheckUpdates.ctiFeed.subscription.pendingAction',
          { defaultMessage: 'View activation details' },
        ),
        fillAction: true,
        showPlanCards: false,
      };
    case 'failed':
      return {
        tone: 'danger',
        iconType: 'alert',
        title: OPEN_FEED_TITLE,
        status: i18n.translate(
          'wazuhCheckUpdates.ctiFeed.subscription.failedStatus',
          { defaultMessage: 'Registration failed' },
        ),
        description: i18n.translate(
          'wazuhCheckUpdates.ctiFeed.subscription.failedDescription',
          {
            defaultMessage:
              'The registration could not be completed. This environment keeps receiving the Open feed.',
          },
        ),
        action: i18n.translate(
          'wazuhCheckUpdates.ctiFeed.subscription.failedAction',
          { defaultMessage: 'View details' },
        ),
        fillAction: true,
        showPlanCards: false,
      };
    case 'unreachable':
      return {
        tone: 'primary',
        iconType: 'offline',
        title: i18n.translate(
          'wazuhCheckUpdates.ctiFeed.subscription.unreachableTitle',
          { defaultMessage: 'Wazuh CTI subscription' },
        ),
        status: i18n.translate(
          'wazuhCheckUpdates.ctiFeed.subscription.unreachableStatus',
          { defaultMessage: 'Offline' },
        ),
        description: i18n.translate(
          'wazuhCheckUpdates.ctiFeed.subscription.unreachableDescription',
          {
            defaultMessage:
              'Wazuh Cyber Threat Intelligence is not reachable from this environment, so the registration and the plan cannot be shown. The feed content already in the indexer stays in use, and this panel updates once Wazuh CTI is reachable.',
          },
        ),
        fillAction: false,
        showPlanCards: false,
      };
    default:
      return {
        tone: 'primary',
        iconType: 'globe',
        title: OPEN_FEED_TITLE,
        status: i18n.translate(
          'wazuhCheckUpdates.ctiFeed.subscription.notRegisteredStatus',
          { defaultMessage: 'Not registered' },
        ),
        description: i18n.translate(
          'wazuhCheckUpdates.ctiFeed.subscription.notRegisteredDescription',
          {
            defaultMessage:
              'This environment receives the Open feed. Register it with Wazuh Cyber Threat Intelligence to manage it from the Wazuh Console and upgrade to the Professional feed.',
          },
        ),
        action: i18n.translate(
          'wazuhCheckUpdates.ctiFeed.subscription.notRegisteredAction',
          { defaultMessage: 'Register' },
        ),
        fillAction: true,
        showPlanCards: true,
      };
  }
}

const HEALTH_COLOR: Record<Tone, string> = {
  success: 'success',
  warning: 'warning',
  danger: 'danger',
  primary: 'subdued',
};

export interface SubscriptionPanelProps {
  statusCTI: ISubscriptionResponse;
  loading: boolean;
  deviceFlowActive: boolean;
  onOpenRegistration: () => void;
  /** Called once the local registration was cleared, to refresh the page. */
  onRegistrationCleared: () => void;
}

export const SubscriptionPanel: React.FC<SubscriptionPanelProps> = ({
  statusCTI,
  loading,
  deviceFlowActive,
  onOpenRegistration,
  onRegistrationCleared,
}) => {
  const subscription = ctiFlowState.getSubscription();
  const ctiUnreachable = isCtiSubscriptionUnreachable(subscription);
  const state = getSubscriptionState(
    statusCTI,
    deviceFlowActive,
    ctiUnreachable,
  );
  const subscriptionMessage = subscription?.message;
  const view = getSubscriptionView(state, subscriptionMessage?.plan);
  const registered = state === 'registered';
  // The public plan is the Open feed; any other plan is the Professional one.
  const plan = subscriptionMessage?.plan;
  // An environment that is not registered receives the Open feed.
  const currentPlan: FeedPlan | null =
    state === 'notRegistered'
      ? 'open'
      : plan
      ? plan.is_public
        ? 'open'
        : 'professional'
      : null;
  // When the Wazuh Console registered this environment, shown under the plan.
  const registeredAt = subscriptionMessage?.environment?.registered_at;
  const registeredDate = formatCtiDate(registeredAt);
  // Only a registration the indexer holds can be cleared.
  const clearable = registered && Boolean(subscriptionMessage?.is_registered);
  const clearPermission = useCtiRegistrationPermission(clearable, 'clear');
  const showOptions =
    clearable && !clearPermission.loading && clearPermission.accessAllowed;

  return (
    <EuiPanel
      hasBorder
      paddingSize='l'
      className='ctiFeed__panel'
      data-test-subj='ctiFeedSubscriptionPanel'
    >
      <EuiFlexGroup
        justifyContent='spaceBetween'
        alignItems='center'
        gutterSize='s'
        responsive={false}
      >
        <EuiFlexItem>
          <EuiTitle size='xs'>
            <h2>
              {i18n.translate('wazuhCheckUpdates.ctiFeed.subscription.title', {
                defaultMessage: 'Subscription',
              })}
            </h2>
          </EuiTitle>
        </EuiFlexItem>
        {showOptions && !loading ? (
          <EuiFlexItem grow={false}>
            <RegistrationOptions onCleared={onRegistrationCleared} />
          </EuiFlexItem>
        ) : null}
      </EuiFlexGroup>
      <EuiSpacer size='m' />
      {loading ? (
        <EuiLoadingContent
          lines={4}
          data-test-subj='ctiFeedSubscriptionLoading'
        />
      ) : (
        <>
          <EuiFlexGroup gutterSize='m' alignItems='center' responsive={false}>
            <EuiFlexItem grow={false}>
              <span
                className={`ctiFeed__badgeIcon ctiFeed__badgeIcon--${view.tone}`}
              >
                <EuiIcon type={view.iconType} size='l' aria-hidden />
              </span>
            </EuiFlexItem>
            <EuiFlexItem>
              <EuiFlexGroup
                gutterSize='s'
                alignItems='center'
                wrap
                responsive={false}
              >
                <EuiFlexItem grow={false}>
                  <EuiTitle size='s'>
                    <h3 data-test-subj='ctiFeedSubscriptionTitle'>
                      {view.title}
                    </h3>
                  </EuiTitle>
                </EuiFlexItem>
                <EuiFlexItem grow={false}>
                  <EuiHealth
                    color={HEALTH_COLOR[view.tone]}
                    data-test-subj='ctiFeedSubscriptionStatus'
                  >
                    {view.status}
                  </EuiHealth>
                </EuiFlexItem>
              </EuiFlexGroup>
              {registered && registeredDate && registeredAt ? (
                <EuiText size='s' color='subdued'>
                  <EuiToolTip content={formatCtiTimestamp(registeredAt)}>
                    <time
                      dateTime={registeredAt}
                      data-test-subj='ctiFeedSubscriptionRegisteredAt'
                    >
                      {i18n.translate(
                        'wazuhCheckUpdates.ctiFeed.subscription.registeredOn',
                        {
                          defaultMessage: 'Registered {date}',
                          values: { date: registeredDate },
                        },
                      )}
                    </time>
                  </EuiToolTip>
                </EuiText>
              ) : null}
            </EuiFlexItem>
          </EuiFlexGroup>
          <EuiSpacer size='m' />
          <EuiText size='s' color='subdued'>
            <p>{view.description}</p>
          </EuiText>
          {registered && ctiUnreachable ? (
            <EuiText
              size='xs'
              color='subdued'
              data-test-subj='ctiFeedSubscriptionUnreachable'
            >
              <p>
                <EuiIcon type='offline' size='s' aria-hidden />{' '}
                {i18n.translate(
                  'wazuhCheckUpdates.ctiFeed.subscription.planUnreachable',
                  {
                    defaultMessage:
                      'The plan details cannot be shown right now: Wazuh CTI is not reachable. The registration is unchanged.',
                  },
                )}
              </p>
            </EuiText>
          ) : null}
          {registered ? (
            <>
              <EuiSpacer size='m' />
              <SubscriptionDetails
                message={subscriptionMessage}
                environmentUid={ctiFlowState.getEnvironmentUid()}
              />
            </>
          ) : null}
          {view.showPlanCards ? (
            <>
              <EuiSpacer size='m' />
              <PlanCards currentPlan={currentPlan} />
            </>
          ) : null}
          {registered ? (
            <>
              <EuiSpacer size='m' />
              <EuiText size='s'>
                <EuiLink
                  href={`${WAZUH_CTI_CONSOLE_HREF}${ctiConsolePaths.deployments}`}
                  target='_blank'
                  rel='noopener noreferrer'
                  external
                  data-test-subj='ctiFeedSubscriptionConsoleLink'
                >
                  {i18n.translate(
                    'wazuhCheckUpdates.ctiFeed.subscription.openConsole',
                    { defaultMessage: 'Manage in Wazuh Console' },
                  )}
                </EuiLink>
              </EuiText>
            </>
          ) : null}
          {view.action ? (
            <>
              <EuiSpacer size='l' />
              <EuiButton
                fill={view.fillAction}
                onClick={onOpenRegistration}
                iconType={state === 'notRegistered' ? 'globe' : undefined}
                data-test-subj='ctiFeedSubscriptionAction'
              >
                {view.action}
              </EuiButton>
            </>
          ) : null}
        </>
      )}
    </EuiPanel>
  );
};
