import '@testing-library/jest-dom';
import React from 'react';
import { render, screen } from '@testing-library/react';
import { PolicyIndexerPermissions } from './policy-indexer-permissions';

jest.mock('../../../../common/services/web_documentation', () => ({
  webDocumentationLink: (path: string) => `https://docs.example/${path}`,
}));
jest.mock('../components/users-and-data-access-link', () => ({
  UsersAndDataAccessLink: ({ openInNewTab }: { openInNewTab?: boolean }) => (
    <a href='/users' target={openInNewTab ? '_blank' : undefined}>
      Users and data access
    </a>
  ),
}));

const GROUP_NOTE = /A change in the group membership of an agent/;
const QUERY = /wazuh\.agent\.(groups|id)"/;

const renderPolicy = (effect: string | undefined, ...resources: string[]) =>
  render(
    <PolicyIndexerPermissions
      actions={['agent:read']}
      resources={resources}
      effect={effect}
    />,
  ).container;

describe('PolicyIndexerPermissions', () => {
  it('gives the query of a policy that allows a group and a link that keeps the form open', () => {
    const container = renderPolicy('allow', 'agent:group:web');

    expect(container).toHaveTextContent(
      '{"terms":{"wazuh.agent.groups":["web"]}}',
    );
    expect(screen.getByText(GROUP_NOTE)).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Users and data access' }),
    ).toHaveAttribute('target', '_blank');
  });

  it('omits the note about groups when the policy has only agent IDs', () => {
    const container = renderPolicy('allow', 'agent:id:1');

    expect(container).toHaveTextContent('{"terms":{"wazuh.agent.id":["001"]}}');
    expect(screen.queryByText(GROUP_NOTE)).not.toBeInTheDocument();
  });

  it.each(['agent:group:web', 'agent:id:*'])(
    'explains how to combine a policy that denies %s, without a query',
    resource => {
      const container = renderPolicy('deny', resource);

      expect(container).toHaveTextContent(
        'select all the roles of the user in the form of the Roles mapping tab',
      );
      expect(container).not.toHaveTextContent(QUERY);
      expect(container).not.toHaveTextContent('match_none');
    },
  );

  it('asks for the effect before giving a query', () => {
    const container = renderPolicy(undefined, 'agent:group:web');

    expect(container).toHaveTextContent('Select the effect of the policy');
    expect(container).not.toHaveTextContent(QUERY);
  });

  it.each([
    ['allows all the agents', 'allow', 'agent:id:*'],
    ['has no effect yet and covers all the agents', undefined, 'agent:id:*'],
    ['denies other resources', 'deny', 'group:id:web'],
  ])('shows nothing when the policy %s', (_case, effect, resource) => {
    expect(renderPolicy(effect, resource)).toBeEmptyDOMElement();
  });
});
