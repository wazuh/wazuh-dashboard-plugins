import '@testing-library/jest-dom';
import React from 'react';
import { render, screen } from '@testing-library/react';
import { useIntegration } from '../../../../common/ruleset-management/use-integration';
import { useRulesetManagementApplication } from '../../../../common/ruleset-management/ruleset-management-link';
import { AwsEmptyState } from './aws-empty-state';

jest.mock('../../../../common/ruleset-management/use-integration', () => ({
  useIntegration: jest.fn(),
}));
jest.mock(
  '../../../../common/ruleset-management/ruleset-management-link',
  () => ({
    ...jest.requireActual(
      '../../../../common/ruleset-management/ruleset-management-link',
    ),
    useRulesetManagementApplication: jest.fn(),
  }),
);
jest.mock('../../../../common/no-results/no-results', () => ({
  DiscoverNoResults: () => <div>Default no results</div>,
}));
jest.mock('../../../../common/no-results/module-empty-state', () => ({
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
    allowUnpinAgent,
    children,
  }: Record<string, React.ReactNode>) => (
    <div data-test-subj='prompt' data-unpin={String(allowUnpinAgent)}>
      {title} {hint} {actions} {children}
    </div>
  ),
}));

const DISABLED = { id: 'aws-id', space: 'standard', enabled: false };

describe('AwsEmptyState', () => {
  beforeEach(() => {
    (useRulesetManagementApplication as jest.Mock).mockReturnValue({
      getUrlForApp: (id: string, { path }: { path: string }) =>
        `/app/${id}${path}`,
      navigateToApp: jest.fn(),
    });
  });

  it('tells to enable the integration when it is disabled, and links it', () => {
    (useIntegration as jest.Mock).mockReturnValue(DISABLED);
    const { container } = render(<AwsEmptyState />);

    expect(useIntegration).toHaveBeenCalledWith('aws');
    expect(container).toHaveTextContent('The aws integration is disabled');
    expect(container).toHaveTextContent('AWS events are discarded');
    expect(
      screen.getByRole('link', { name: 'Open the aws integration' }),
    ).toHaveAttribute(
      'href',
      '/app/sa-integrations#/integrations/aws-id?space=standard',
    );
    expect(container.querySelector('[data-unpin="false"]')).toBeInTheDocument();
    expect(screen.queryByText('Default no results')).not.toBeInTheDocument();
  });

  it('has no link when Ruleset management is not available', () => {
    (useIntegration as jest.Mock).mockReturnValue(DISABLED);
    (useRulesetManagementApplication as jest.Mock).mockReturnValue(undefined);
    const { container } = render(<AwsEmptyState />);

    expect(container).toHaveTextContent('The aws integration is disabled');
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it.each([
    ['is enabled', { ...DISABLED, enabled: true }],
    ['is loading or its state is unknown', undefined],
  ])('keeps the default prompt when the integration %s', (_, integration) => {
    (useIntegration as jest.Mock).mockReturnValue(integration);
    render(<AwsEmptyState />);

    expect(screen.getByText('Default no results')).toBeInTheDocument();
  });
});
