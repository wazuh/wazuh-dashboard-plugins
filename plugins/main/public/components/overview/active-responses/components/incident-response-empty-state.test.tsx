import '@testing-library/jest-dom';
import React from 'react';
import { render } from '@testing-library/react';
import { BehaviorSubject } from 'rxjs';
import { IncidentResponseEmptyState } from './incident-response-empty-state';

const mockApplications$ = new BehaviorSubject<ReadonlyMap<string, unknown>>(
  new Map(),
);

jest.mock('../../../../kibana-services', () => ({
  getCore: () => ({
    application: {
      applications$: mockApplications$,
      getUrlForApp: (appId: string, options?: { path?: string }) =>
        `/app/${appId}${options?.path ?? ''}`,
    },
  }),
}));
jest.mock(
  '../../../../../../../src/plugins/opensearch_dashboards_react/public',
  () => ({
    RedirectAppLinks: ({ children }: { children: React.ReactNode }) => (
      <>{children}</>
    ),
  }),
);
jest.mock('../../../common/welcome/home-overview/utils/navigation', () => ({
  getCreateActiveResponseUrl: () =>
    '/app/active-responses#/create-active-response',
  isActiveResponsesRegistered: (applications: ReadonlyMap<string, unknown>) =>
    applications.has('active-responses'),
}));
jest.mock('../../../common/no-results/no-results', () => ({
  DiscoverNoResults: ({
    actions,
    showLegacyAgentNotice,
  }: {
    actions?: React.ReactNode[];
    showLegacyAgentNotice?: boolean;
  }) => (
    <div
      data-test-subj='discoverNoResults'
      data-legacy-notice={String(Boolean(showLegacyAgentNotice))}
    >
      {actions}
    </div>
  ),
}));

describe('IncidentResponseEmptyState', () => {
  it('offers to create an active response when the Active Responses app is installed', () => {
    mockApplications$.next(new Map([['active-responses', {}]]));
    render(<IncidentResponseEmptyState />);

    const link = document.querySelector(
      '[data-test-subj="wzIncidentResponseEmptyStateCreateLink"]',
    );
    expect(link).toHaveTextContent('Create active response');
    expect(link).toHaveAttribute(
      'href',
      '/app/active-responses#/create-active-response',
    );
  });

  it('offers no link when the Active Responses app is not installed', () => {
    mockApplications$.next(new Map());
    render(<IncidentResponseEmptyState />);

    expect(
      document.querySelector('[data-test-subj="discoverNoResults"]'),
    ).toBeInTheDocument();
    expect(
      document.querySelector(
        '[data-test-subj="wzIncidentResponseEmptyStateCreateLink"]',
      ),
    ).not.toBeInTheDocument();
  });

  it('passes the legacy agent notice to the empty state', () => {
    mockApplications$.next(new Map());
    render(<IncidentResponseEmptyState showLegacyAgentNotice />);

    expect(
      document.querySelector('[data-test-subj="discoverNoResults"]'),
    ).toHaveAttribute('data-legacy-notice', 'true');
  });
});
