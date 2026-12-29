import '@testing-library/jest-dom';
import React from 'react';
import { render, screen } from '@testing-library/react';
import {
  IndexerPermissionsCallout,
  QueryInstructions,
} from './indexer-permissions-callout';

jest.mock('../../../../common/services/web_documentation', () => ({
  webDocumentationLink: (path: string) => `https://docs.example/${path}`,
}));
const GROUP_NOTE = /A change in the group membership of an agent/;
const SINGLE_ROLE_NOTE =
  'Put all the limits of a user in the query of a single indexer role.';

describe('IndexerPermissionsCallout', () => {
  it('shows the generic example queries by default', () => {
    const { container } = render(<IndexerPermissionsCallout />);

    expect(container).toHaveTextContent(
      '{"terms":{"wazuh.agent.groups":["<group>"]}}',
    );
    expect(container).toHaveTextContent(
      '{"term":{"wazuh.agent.id":"<agent id>"}}',
    );
    expect(container).toHaveTextContent(SINGLE_ROLE_NOTE);
    expect(screen.getByText(GROUP_NOTE)).toBeInTheDocument();
  });

  it('replaces the examples with the instructions of the form', () => {
    const { container } = render(
      <IndexerPermissionsCallout showGroupNote={false}>
        instructions
      </IndexerPermissionsCallout>,
    );

    expect(container).toHaveTextContent('instructions');
    expect(container).not.toHaveTextContent('<group>');
    expect(container).toHaveTextContent(SINGLE_ROLE_NOTE);
    expect(screen.queryByText(GROUP_NOTE)).not.toBeInTheDocument();
  });
});

describe('QueryInstructions', () => {
  it('shows the query and the indices where it is needed', () => {
    const { container } = render(
      <QueryInstructions intro='intro' query='{"match_none":{}}' />,
    );

    ['intro', '{"match_none":{}}', 'wazuh-states-*'].forEach(text =>
      expect(container).toHaveTextContent(text),
    );
  });
});
