import React from 'react';
import { configure, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { PlanCards } from './plan-cards';

configure({ testIdAttribute: 'data-test-subj' });

describe('PlanCards', () => {
  test('marks the Open feed as the current plan', () => {
    render(<PlanCards currentPlan='open' />);

    const open = screen.getByTestId('ctiFeedPlanCard-open');
    const professional = screen.getByTestId('ctiFeedPlanCard-professional');
    expect(open).toHaveAttribute('data-current', 'true');
    expect(within(open).queryByText('Included')).toBeNull();
    expect(professional).toHaveAttribute('data-current', 'false');
    expect(
      screen.getByTestId('ctiFeedPlanCardCurrent-open'),
    ).toBeInTheDocument();
    expect(
      screen.queryByTestId('ctiFeedPlanCardCurrent-professional'),
    ).toBeNull();
  });

  test('marks the Professional feed as the current plan, the Open one as included', () => {
    render(<PlanCards currentPlan='professional' />);

    const open = screen.getByTestId('ctiFeedPlanCard-open');
    const professional = screen.getByTestId('ctiFeedPlanCard-professional');
    expect(professional).toHaveAttribute('data-current', 'true');
    expect(within(open).getByText('Included')).toBeInTheDocument();
    expect(
      within(professional).getByLabelText('Current plan'),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('ctiFeedPlanCardCurrent-open')).toBeNull();
    expect(professional).toHaveTextContent(
      'Early access to fresh IOCs, rules, decoders, and CVEs.',
    );
    expect(open).toHaveTextContent(
      'Public rules, IOCs and vulnerabilities for every installation.',
    );
  });

  test('links the Feeds page for the details of each feed', () => {
    render(<PlanCards currentPlan='open' />);

    const compare = screen.getByTestId('ctiFeedPlanCardsCompare');
    expect(compare).toHaveTextContent(
      'You can view the specifications and plan details for each feed here',
    );
    expect(compare).toHaveTextContent(/\.$/);
    expect(screen.getByTestId('ctiFeedPlanCardsFeedsLink')).toHaveTextContent(
      'here',
    );
    expect(compare).not.toHaveTextContent('Wazuh Console');
    expect(screen.getByTestId('ctiFeedPlanCardsFeedsLink')).toHaveAttribute(
      'href',
      'https://wazuh.com/cti',
    );
  });

  test('marks no card when the plan is unknown', () => {
    render(<PlanCards currentPlan={null} />);

    expect(screen.getByTestId('ctiFeedPlanCard-open')).toHaveAttribute(
      'data-current',
      'false',
    );
    expect(screen.getByTestId('ctiFeedPlanCard-professional')).toHaveAttribute(
      'data-current',
      'false',
    );
  });

  test('shows no "Your plan" badge on the current plan', () => {
    render(<PlanCards currentPlan='professional' />);

    expect(screen.queryByText('Your plan')).toBeNull();
  });

  test('is read only: no links or buttons', () => {
    render(<PlanCards currentPlan='professional' />);

    const cards = screen.getByTestId('ctiFeedPlanCards');
    expect(within(cards).queryAllByRole('link')).toHaveLength(0);
    expect(within(cards).queryAllByRole('button')).toHaveLength(0);
  });
});
