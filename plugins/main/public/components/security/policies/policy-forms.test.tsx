import '@testing-library/jest-dom';
import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { WzRequest } from '../../../react-services/wz-request';
import { CreatePolicyFlyout } from './create-policy';
import { EditPolicyFlyout } from './edit-policy';

jest.mock('../../../react-services/wz-request', () => ({
  WzRequest: { apiReq: jest.fn() },
}));
jest.mock('../../../react-services/error-handler', () => ({
  ErrorHandler: { info: jest.fn() },
}));
jest.mock('../../../react-services/common-services', () => ({
  getErrorOrchestrator: () => ({ handleError: jest.fn() }),
}));
jest.mock('../../../react-services/wz-api-utils', () => ({
  WzAPIUtils: { isReservedID: (id: number) => id < 100 },
}));
jest.mock('../../common/flyouts', () => ({
  WzFlyout: ({ children }: { children?: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));
jest.mock('../../common/permissions/button', () => ({
  WzButtonPermissions: ({ children }: { children?: React.ReactNode }) => (
    <button>{children}</button>
  ),
}));
jest.mock('../components/indexer-permissions-callout', () => ({
  IndexerPermissionsCallout: ({ scope }: { scope: unknown }) => (
    <div role='note'>{JSON.stringify(scope)}</div>
  ),
}));

const RESPONSES: Record<string, unknown> = {
  '/security/resources': {
    'agent:group': { description: 'Agents of a group' },
    'agent:id': { description: 'Agents by ID' },
  },
  '/security/actions': {
    'agent:read': {
      description: 'Read agents',
      resources: ['agent:id', 'agent:group'],
    },
  },
};

const select = async (row: string, option: string) => {
  const rowElement = document.querySelector<HTMLElement>(
    `[data-test-subj="${row}"]`,
  )!;
  fireEvent.click(rowElement.querySelector('button')!);
  fireEvent.click(await screen.findByRole('option', { name: option }));
};
const click = (testSubj: string) =>
  fireEvent.click(document.querySelector(`[data-test-subj="${testSubj}"]`)!);

const editPolicy = (resources: string[], effect = 'allow') => ({
  id: 100,
  name: 'web-agents',
  policy: { actions: ['agent:read'], resources, effect },
});

describe('Policy forms', () => {
  beforeEach(() => {
    (WzRequest.apiReq as jest.Mock).mockImplementation(
      (_method: string, path: string) =>
        Promise.resolve({ data: { data: RESPONSES[path] } }),
    );
  });

  it('warns in the creation form once the policy is limited to a group', async () => {
    render(<CreatePolicyFlyout closeFlyout={jest.fn()} />);
    await select('createPolicyActionRow', 'agent:read Read agents');
    click('createPolicyAddAction');
    await select('createPolicyResourceRow', 'agent:group Agents of a group');
    expect(screen.queryByRole('note')).not.toBeInTheDocument();

    fireEvent.change(
      document.querySelector(
        '[data-test-subj="createPolicyResourceIdentifier"]',
      )!,
      { target: { value: 'web' } },
    );
    click('createPolicyAddResource');

    expect(
      within(screen.getByRole('note')).getByText(
        '{"effect":"allow","groups":["web"],"agentIds":[]}',
      ),
    ).toBeInTheDocument();
  });

  it('warns in the edition form with the effect of the policy', async () => {
    render(
      <EditPolicyFlyout
        policy={editPolicy(['agent:id:001'], 'deny')}
        closeFlyout={jest.fn()}
      />,
    );

    expect(await screen.findByRole('note')).toHaveTextContent(
      '{"effect":"deny","groups":[],"agentIds":["001"]}',
    );
  });

  it('does not warn in the edition form when the policy covers all the agents', async () => {
    render(
      <EditPolicyFlyout
        policy={editPolicy(['agent:id:*', 'agent:group:*'])}
        closeFlyout={jest.fn()}
      />,
    );

    expect(await screen.findByText('agent:group:*')).toBeInTheDocument();
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });
});
