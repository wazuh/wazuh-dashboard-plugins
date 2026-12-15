/* eslint-disable camelcase -- CTI consumer and query fields keep their API names */
jest.mock('../../plugin-services', () => ({
  getCore: jest.fn(),
  getWazuhCore: () => ({
    utils: { formatUIDate: (date: string) => `formatted ${date}` },
  }),
}));

import React from 'react';
import moment from 'moment';
import { configure, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import {
  ctiConsolePaths,
  statusCodes,
  WAZUH_CTI_CONSOLE_HREF,
} from '../../../common/constants';
import { ctiFlowState } from '../../services/cti-flow-state';
import { getSubscriptionState, SubscriptionPanel } from './subscription-panel';

configure({ testIdAttribute: 'data-test-subj' });

const NOT_FOUND = { status: statusCodes.NOT_FOUND, message: '' };
const SUCCESS = { status: statusCodes.SUCCESS, message: '' };
const FAILED = {
  status: statusCodes.REGISTRATION_FAILED,
  message: 'access_denied',
};

const renderPanel = (
  props: Partial<React.ComponentProps<typeof SubscriptionPanel>> = {},
) => {
  const onOpenRegistration = jest.fn();
  render(
    <SubscriptionPanel
      statusCTI={NOT_FOUND}
      loading={false}
      deviceFlowActive={false}
      onOpenRegistration={onOpenRegistration}
      {...props}
    />,
  );
  return { onOpenRegistration };
};

describe('getSubscriptionState', () => {
  test('maps the registration status to a subscription state', () => {
    expect(getSubscriptionState(SUCCESS, false)).toBe('registered');
    expect(getSubscriptionState(FAILED, false)).toBe('failed');
    expect(getSubscriptionState(NOT_FOUND, true)).toBe('pending');
    expect(getSubscriptionState(NOT_FOUND, false)).toBe('notRegistered');
    expect(getSubscriptionState(NOT_FOUND, false, true)).toBe('unreachable');
    // A known registration or activation wins over an unreachable CTI.
    expect(getSubscriptionState(SUCCESS, false, true)).toBe('registered');
    expect(getSubscriptionState(NOT_FOUND, true, true)).toBe('pending');
  });
});

describe('SubscriptionPanel', () => {
  beforeEach(() => {
    ctiFlowState.reset();
  });

  test('shows a placeholder while the status loads', () => {
    renderPanel({ loading: true });

    expect(
      screen.getByTestId('ctiFeedSubscriptionLoading'),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('ctiFeedSubscriptionAction')).toBeNull();
  });

  test('offers to register and compares the plans when not registered', () => {
    const { onOpenRegistration } = renderPanel();

    // The plan cards name the plan: the header keeps only the status.
    expect(screen.queryByTestId('ctiFeedSubscriptionTitle')).toBeNull();
    expect(screen.getByTestId('ctiFeedSubscriptionStatus')).toHaveTextContent(
      'Not registered',
    );
    expect(
      screen.getByTestId('ctiFeedPlanCard-professional'),
    ).toHaveTextContent('Professional Feed');

    fireEvent.click(screen.getByTestId('ctiFeedSubscriptionAction'));
    expect(onOpenRegistration).toHaveBeenCalledTimes(1);
  });

  test('says that Wazuh CTI is unreachable instead of offering to register', () => {
    ctiFlowState.setSubscription({ status: 504, message: null });

    renderPanel();

    expect(screen.getByTestId('ctiFeedSubscriptionStatus')).toHaveTextContent(
      'Offline',
    );
    expect(screen.queryByTestId('ctiFeedSubscriptionAction')).toBeNull();
    expect(screen.queryByTestId('ctiFeedPlanCard-professional')).toBeNull();
  });

  test('keeps a registration whose plan cannot be read and says why', () => {
    ctiFlowState.setSubscription({ status: 502, message: null });

    renderPanel({ statusCTI: SUCCESS });

    expect(screen.getByTestId('ctiFeedSubscriptionStatus')).toHaveTextContent(
      'Registered',
    );
    expect(
      screen.getByTestId('ctiFeedSubscriptionUnreachable'),
    ).toHaveTextContent('The registration is unchanged.');
  });

  test.each([500, 503])(
    'does not call an indexer error (%i) unreachable',
    status => {
      ctiFlowState.setSubscription({ status, message: null });

      renderPanel();

      expect(
        screen.getByTestId('ctiFeedSubscriptionStatus'),
      ).not.toHaveTextContent('Offline');
    },
  );

  test('does not call a denied plan read unreachable', () => {
    ctiFlowState.setSubscription({ status: 403, message: null });

    renderPanel({ statusCTI: SUCCESS });

    expect(screen.queryByTestId('ctiFeedSubscriptionUnreachable')).toBeNull();
  });

  test('shows the status, not the plan name, once registered', () => {
    ctiFlowState.setSubscription({
      status: 200,
      message: {
        is_registered: true,
        plan: { name: 'Pro Plan', is_public: false },
      },
    });

    renderPanel({ statusCTI: SUCCESS });

    expect(screen.queryByTestId('ctiFeedSubscriptionTitle')).toBeNull();
    expect(screen.getByTestId('ctiFeedSubscriptionStatus')).toHaveTextContent(
      'Registered',
    );
    expect(screen.queryByTestId('ctiFeedSubscriptionAction')).toBeNull();
  });

  test('suggests the Professional feed when registered on the Open one', () => {
    ctiFlowState.setSubscription({
      status: 200,
      message: {
        is_registered: true,
        plan: { name: 'Open', is_public: true },
      },
    });

    renderPanel({ statusCTI: SUCCESS });

    expect(screen.queryByTestId('ctiFeedSubscriptionTitle')).toBeNull();
    expect(screen.getByTestId('ctiFeedSubscriptionStatus')).toHaveTextContent(
      'Registered',
    );
    expect(
      screen.getByText(
        'This deployment is linked to the Wazuh Console. You can add the Professional Feed.',
      ),
    ).toBeInTheDocument();
    // The plans are compared in cards, the Open one marked as this plan.
    expect(screen.getByTestId('ctiFeedPlanCard-open')).toHaveAttribute(
      'data-current',
      'true',
    );
    expect(
      screen.getByTestId('ctiFeedPlanCard-professional'),
    ).toHaveTextContent(
      'Early access to fresh IOCs, rules, decoders, and CVEs.',
    );
    expect(screen.queryByTestId('ctiFeedSubscriptionAction')).toBeNull();
  });

  test('marks the Professional plan card on the Professional feed', () => {
    ctiFlowState.setSubscription({
      status: 200,
      message: {
        is_registered: true,
        plan: { name: 'Professional', is_public: false },
      },
    });

    renderPanel({ statusCTI: SUCCESS });

    expect(screen.getByTestId('ctiFeedPlanCard-professional')).toHaveAttribute(
      'data-current',
      'true',
    );
    expect(screen.getByTestId('ctiFeedPlanCard-open')).toHaveAttribute(
      'data-current',
      'false',
    );
  });

  test('shows the plan cards before the registration, the Open feed as the plan', () => {
    renderPanel();

    expect(screen.getByTestId('ctiFeedPlanCard-open')).toHaveAttribute(
      'data-current',
      'true',
    );
    expect(screen.getByTestId('ctiFeedPlanCard-professional')).toHaveAttribute(
      'data-current',
      'false',
    );
    // Not registered: still the Register button, no console link.
    expect(screen.getByTestId('ctiFeedSubscriptionAction')).toHaveTextContent(
      'Register',
    );
    expect(screen.queryByTestId('ctiFeedSubscriptionConsoleLink')).toBeNull();
  });

  test('shows no plan cards while an activation is pending or after a failure', () => {
    renderPanel({ deviceFlowActive: true });
    expect(screen.queryByTestId('ctiFeedPlanCards')).toBeNull();
  });

  test('shows only the status when the plan is unknown', () => {
    renderPanel({ statusCTI: SUCCESS });

    expect(screen.queryByTestId('ctiFeedSubscriptionTitle')).toBeNull();
    expect(screen.getByTestId('ctiFeedSubscriptionHeader')).toHaveTextContent(
      'Registered',
    );
  });

  test('points to the activation details while activation is pending', () => {
    renderPanel({ deviceFlowActive: true });

    expect(screen.getByTestId('ctiFeedSubscriptionTitle')).toHaveTextContent(
      'Registration pending',
    );
    expect(screen.getByTestId('ctiFeedSubscriptionAction')).toHaveTextContent(
      'View registration details',
    );
  });

  test('reports a failed registration', () => {
    renderPanel({ statusCTI: FAILED });

    expect(screen.getByTestId('ctiFeedSubscriptionStatus')).toHaveTextContent(
      'Registration failed',
    );
  });

  test('says which feed a registered environment is on', () => {
    ctiFlowState.setSubscription({
      status: 200,
      message: {
        is_registered: true,
        plan: { name: 'Professional', is_public: false },
      },
    });

    renderPanel({ statusCTI: SUCCESS });

    expect(
      screen.getByText(
        'This deployment has the Professional Feed: early access to fresh IOCs, rules, decoders, and CVEs.',
      ),
    ).toBeInTheDocument();
  });

  test('lists the environment identity and the subscription dates', () => {
    ctiFlowState.setEnvironmentUid('9ckQEmDsQ9eReRTUH4xPMg');
    ctiFlowState.setSubscription({
      status: 200,
      message: {
        is_registered: true,
        plan: { name: 'Professional', is_public: false },
        environment: {
          name: 'environment-01',
          organization: { name: 'Acme Corp' },
          registered_at: '2026-03-01T10:00:00Z',
          subscriptions: [
            {
              plan: 'Professional',
              interval: 'year',
              started_at: '2026-03-01T10:00:00Z',
              renews_at: '2027-03-01T10:00:00Z',
              expires_at: null,
            },
          ],
        },
      },
    });

    renderPanel({ statusCTI: SUCCESS });

    const details = screen.getByTestId('ctiFeedSubscriptionDetails');
    expect(details).toHaveTextContent('environment-01');
    expect(details).toHaveTextContent('Acme Corp');
    expect(details).toHaveTextContent('9ckQEmDsQ9eReRTUH4xPMg');
    expect(details).toHaveTextContent('Yearly');
    expect(details).toHaveTextContent('Renews');
    expect(details).not.toHaveTextContent('Registered');
  });

  test('shows the registration date in the header, next to the status', () => {
    ctiFlowState.setSubscription({
      status: 200,
      message: {
        is_registered: true,
        plan: { name: 'Professional', is_public: false },
        environment: { registered_at: '2026-02-01T10:00:00Z' },
      },
    });

    renderPanel({ statusCTI: SUCCESS });

    expect(
      screen.getByTestId('ctiFeedSubscriptionRegisteredAt'),
    ).toHaveTextContent(`Since ${moment('2026-02-01T10:00:00Z').format('ll')}`);
  });

  test('shows no registration date when the console did not report one', () => {
    ctiFlowState.setSubscription({
      status: 200,
      message: {
        is_registered: true,
        plan: { name: 'Professional', is_public: false },
      },
    });

    renderPanel({ statusCTI: SUCCESS });

    expect(screen.queryByTestId('ctiFeedSubscriptionRegisteredAt')).toBeNull();
  });

  test('opens the console from a registered environment', () => {
    ctiFlowState.setSubscription({
      status: 200,
      message: {
        is_registered: true,
        plan: { name: 'Professional', is_public: false },
      },
    });

    renderPanel({ statusCTI: SUCCESS });

    const link = screen.getByTestId('ctiFeedSubscriptionConsoleLink');
    expect(link).toHaveAttribute(
      'href',
      `${WAZUH_CTI_CONSOLE_HREF}${ctiConsolePaths.deployments}`,
    );
    expect(link).toHaveAttribute(
      'href',
      'https://console.cloud.wazuh.com/cti/deployments',
    );
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveTextContent('Manage in Wazuh Console');
  });

  test('shows no details or console link before the registration', () => {
    ctiFlowState.setEnvironmentUid('9ckQEmDsQ9eReRTUH4xPMg');

    renderPanel();

    expect(screen.queryByTestId('ctiFeedSubscriptionDetails')).toBeNull();
    expect(screen.queryByTestId('ctiFeedSubscriptionConsoleLink')).toBeNull();
  });
});
