import '@testing-library/jest-dom';
import React from 'react';
import { render, screen } from '@testing-library/react';
import { useIntegration } from './use-integration';
import { useRulesetManagementApplication } from './ruleset-management-link';
import { IntegrationEmptyState } from './integration-empty-state';
import { CLOUD_INTEGRATIONS } from './cloud-integrations';

jest.mock('./use-integration', () => ({
  useIntegration: jest.fn(),
}));
jest.mock('./ruleset-management-link', () => ({
  ...jest.requireActual('./ruleset-management-link'),
  useRulesetManagementApplication: jest.fn(),
}));
jest.mock('../no-results/no-results', () => ({
  DiscoverNoResults: ({ reason }: { reason?: string }) => (
    <div>Default no results{reason && `: ${reason}`}</div>
  ),
}));
jest.mock('../no-results/module-empty-state', () => ({
  ModuleEmptyStateList: ({ items }: { items: string[] }) => (
    <ol>
      {items.map(item => (
        <li key={item}>{item}</li>
      ))}
    </ol>
  ),
  ModuleEmptyState: ({
    title,
    hint,
    actions,
    children,
  }: Record<string, React.ReactNode>) => (
    <div data-test-subj='prompt'>
      {title} {hint} {actions} {children}
    </div>
  ),
}));

const AWS = CLOUD_INTEGRATIONS['amazon-web-services'];
const DISABLED = { id: 'aws-id', space: 'standard', enabled: false };

describe('IntegrationEmptyState', () => {
  beforeEach(() => {
    (useRulesetManagementApplication as jest.Mock).mockReturnValue({
      getUrlForApp: (id: string, { path }: { path: string }) =>
        `/app/${id}${path}`,
      navigateToApp: jest.fn(),
    });
  });

  it('tells to enable the integration when it is disabled, and links it', () => {
    (useIntegration as jest.Mock).mockReturnValue(DISABLED);
    const { container } = render(<IntegrationEmptyState {...AWS} />);

    expect(useIntegration).toHaveBeenCalledWith('aws', 'aws');
    expect(container).toHaveTextContent('The aws integration is disabled');
    expect(container).toHaveTextContent('AWS events are discarded');
    expect(
      screen.getByRole('link', { name: 'Open the aws integration' }),
    ).toHaveAttribute(
      'href',
      '/app/sa-integrations#/integrations/aws-id?space=standard',
    );
    expect(container).toHaveTextContent(
      'To see findings received before it was disabled, try changing the search or time range.',
    );
    expect(screen.queryByText('Default no results')).not.toBeInTheDocument();
  });

  it.each([
    ['google-cloud', 'gcp', 'Google Cloud'],
    ['github', 'github', 'GitHub'],
    ['office365', 'o365', 'Office 365'],
    ['microsoft-graph-api', 'azure', 'Microsoft Graph'],
  ] as const)('names the integration of %s', (appId, integration, service) => {
    (useIntegration as jest.Mock).mockReturnValue(DISABLED);
    const { container } = render(
      <IntegrationEmptyState {...CLOUD_INTEGRATIONS[appId]} />,
    );

    expect(useIntegration).toHaveBeenCalledWith(integration, undefined);
    expect(container).toHaveTextContent(
      `The ${integration} integration is disabled`,
    );
    expect(container).toHaveTextContent(`${service} events are discarded`);
  });

  it('has no link when Ruleset management is not available', () => {
    (useIntegration as jest.Mock).mockReturnValue(DISABLED);
    (useRulesetManagementApplication as jest.Mock).mockReturnValue(undefined);
    const { container } = render(<IntegrationEmptyState {...AWS} />);

    expect(container).toHaveTextContent('The aws integration is disabled');
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('keeps the default prompt when the integration is enabled', () => {
    (useIntegration as jest.Mock).mockReturnValue({
      ...DISABLED,
      enabled: true,
    });
    const { container } = render(<IntegrationEmptyState {...AWS} />);

    expect(container).toHaveTextContent(/^Default no results$/);
  });

  it('mentions the integration in the default prompt when its state is not known', () => {
    (useIntegration as jest.Mock).mockReturnValue(undefined);
    const { container } = render(<IntegrationEmptyState {...AWS} />);

    expect(container).toHaveTextContent(
      'Default no results: Findings appear after the aws integration is enabled',
    );
  });
});
