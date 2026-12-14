import React from 'react';
import { i18n } from '@osd/i18n';
import { FormattedMessage } from '@osd/i18n/react';
import {
  EuiBadge,
  EuiFlexGroup,
  EuiFlexItem,
  EuiLink,
  EuiPanel,
  EuiSpacer,
  EuiText,
  EuiTitle,
} from '@elastic/eui';
import {
  ctiConsolePaths,
  WAZUH_CTI_CONSOLE_HREF,
} from '../../../common/constants';

/** What each feed brings. */
const OPEN_FEED_DESCRIPTION = i18n.translate(
  'wazuhCheckUpdates.ctiFeed.subscription.tiers.openDescription',
  {
    defaultMessage:
      'Public rules, IOCs and vulnerabilities for every installation.',
  },
);

const PROFESSIONAL_FEED_DESCRIPTION = i18n.translate(
  'wazuhCheckUpdates.ctiFeed.subscription.tiers.proDescription',
  {
    defaultMessage: 'Early access to fresh IOCs, rules, decoders, and CVEs.',
  },
);

export type FeedPlan = 'open' | 'professional';

interface PlanCardProps {
  plan: FeedPlan;
  title: string;
  description: string;
  current: boolean;
  /** Badge of a plan that is not the current one, if any. */
  idleBadge?: string;
}

const PlanCard: React.FC<PlanCardProps> = ({
  plan,
  title,
  description,
  current,
  idleBadge,
}) => (
  <EuiPanel
    hasBorder
    hasShadow={false}
    paddingSize='m'
    color={current ? 'primary' : 'plain'}
    className={`ctiFeed__planCard${
      current ? ' ctiFeed__planCard--current' : ''
    }`}
    data-test-subj={`ctiFeedPlanCard-${plan}`}
    data-current={current}
  >
    <EuiFlexGroup
      gutterSize='s'
      alignItems='center'
      justifyContent='spaceBetween'
      responsive={false}
      wrap
    >
      <EuiFlexItem grow={false}>
        <EuiTitle size='xs'>
          <h4>{title}</h4>
        </EuiTitle>
      </EuiFlexItem>
      {!current && idleBadge ? (
        <EuiFlexItem grow={false}>
          <EuiBadge color='hollow'>{idleBadge}</EuiBadge>
        </EuiFlexItem>
      ) : null}
    </EuiFlexGroup>
    <EuiText size='s' color='subdued'>
      <p>{description}</p>
    </EuiText>
  </EuiPanel>
);

export interface PlanCardsProps {
  /** The plan this environment is on; `null` when it is not known. */
  currentPlan: FeedPlan | null;
}

/**
 * The Open and Professional feeds side by side, read only, with the plan this
 * environment is on highlighted. The specifications and plan details of each feed are set
 * in the Wazuh Console, so the cards link to its Feeds page instead of repeating them.
 */
export const PlanCards: React.FC<PlanCardsProps> = ({ currentPlan }) => (
  <>
    <EuiFlexGroup gutterSize='m' wrap data-test-subj='ctiFeedPlanCards'>
      <EuiFlexItem style={{ minWidth: 200 }}>
        <PlanCard
          plan='open'
          title={i18n.translate(
            'wazuhCheckUpdates.ctiFeed.subscription.plans.openTitle',
            { defaultMessage: 'Open feed' },
          )}
          description={OPEN_FEED_DESCRIPTION}
          current={currentPlan === 'open'}
          idleBadge={i18n.translate(
            'wazuhCheckUpdates.ctiFeed.subscription.plans.included',
            { defaultMessage: 'Included' },
          )}
        />
      </EuiFlexItem>
      <EuiFlexItem style={{ minWidth: 200 }}>
        <PlanCard
          plan='professional'
          title={i18n.translate(
            'wazuhCheckUpdates.ctiFeed.subscription.plans.professionalTitle',
            { defaultMessage: 'Professional feed' },
          )}
          description={PROFESSIONAL_FEED_DESCRIPTION}
          current={currentPlan === 'professional'}
        />
      </EuiFlexItem>
    </EuiFlexGroup>
    <EuiSpacer size='s' />
    <EuiText size='xs' color='subdued' data-test-subj='ctiFeedPlanCardsCompare'>
      <FormattedMessage
        id='wazuhCheckUpdates.ctiFeed.subscription.plans.compare'
        defaultMessage='You can view the specifications and plan details for each feed on the {feedsLink} page of the Wazuh Console.'
        values={{
          feedsLink: (
            <EuiLink
              href={`${WAZUH_CTI_CONSOLE_HREF}${ctiConsolePaths.feeds}`}
              target='_blank'
              rel='noopener noreferrer'
              external
              data-test-subj='ctiFeedPlanCardsFeedsLink'
            >
              <FormattedMessage
                id='wazuhCheckUpdates.ctiFeed.subscription.plans.feedsLink'
                defaultMessage='Feeds'
              />
            </EuiLink>
          ),
        }}
      />
    </EuiText>
  </>
);
