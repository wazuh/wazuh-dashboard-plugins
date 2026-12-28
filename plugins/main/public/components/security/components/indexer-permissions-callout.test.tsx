import '@testing-library/jest-dom';
import React from 'react';
import { render, screen } from '@testing-library/react';
import {
  IndexerPermissionsCallout,
  RolesIndexerPermissionsCallout,
} from './indexer-permissions-callout';

jest.mock('../../../../common/services/web_documentation', () => ({
  webDocumentationLink: (path: string) => `https://docs.example/${path}`,
}));
jest.mock('./users-and-data-access-link', () => ({
  UsersAndDataAccessLink: ({ openInNewTab }: { openInNewTab?: boolean }) => (
    <a href='/users' target={openInNewTab ? '_blank' : undefined}>
      Users and data access
    </a>
  ),
}));

const GROUP_NOTE = /A change in the group membership of an agent/;

describe('IndexerPermissionsCallout', () => {
  it('shows the generic example queries without a scope', () => {
    const { container } = render(<IndexerPermissionsCallout />);

    expect(container).toHaveTextContent(
      '{"terms":{"wazuh.agent.groups":["<group>"]}}',
    );
    expect(container).toHaveTextContent(
      '{"term":{"wazuh.agent.id":"<agent id>"}}',
    );
    expect(screen.getByText(GROUP_NOTE)).toBeInTheDocument();
  });

  it('shows the query of the scope, the indices and a link that keeps the form open', () => {
    const { container } = render(
      <IndexerPermissionsCallout
        scope={{ effect: 'allow', groups: ['web'], agentIds: [] }}
      />,
    );

    expect(container).toHaveTextContent(
      '{"terms":{"wazuh.agent.groups":["web"]}}',
    );
    expect(container).not.toHaveTextContent('<group>');
    expect(container).toHaveTextContent('wazuh-states-*');
    expect(screen.getByText(GROUP_NOTE)).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Users and data access' }),
    ).toHaveAttribute('target', '_blank');
  });

  it('omits the note about groups when the scope has only agent IDs', () => {
    render(
      <IndexerPermissionsCallout
        scope={{ effect: 'allow', groups: [], agentIds: ['001'] }}
      />,
    );

    expect(screen.queryByText(GROUP_NOTE)).not.toBeInTheDocument();
  });
});

describe('RolesIndexerPermissionsCallout', () => {
  it('says that the data is not limited and where to limit it', () => {
    const { container } = render(<RolesIndexerPermissionsCallout />);

    expect(container).toHaveTextContent(
      'The selected roles limit the agents that the user sees, but not the findings, events and states of the other agents.',
    );
    expect(
      screen.getByRole('link', { name: 'Users and data access' }),
    ).toHaveAttribute('target', '_blank');
  });
});
