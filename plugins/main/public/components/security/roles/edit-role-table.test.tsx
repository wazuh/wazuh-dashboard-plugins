import React from 'react';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { EditRolesTable, ExpandedTableRow } from './edit-role-table';
import { WzRequest } from '../../../react-services/wz-request';
import { ErrorHandler } from '../../../react-services/error-handler';
import { getErrorOrchestrator } from '../../../react-services/common-services';

jest.mock('../../common/hocs', () => ({
  withErrorBoundary: (Component: React.ComponentType) => Component,
}));
jest.mock('../../../react-services/wz-request', () => ({
  WzRequest: { apiReq: jest.fn() },
}));
jest.mock('../../../react-services/error-handler', () => ({
  ErrorHandler: { info: jest.fn(), handle: jest.fn() },
}));
jest.mock('../../common/permissions/button', () => ({
  WzButtonPermissions: ({ onClick }: { onClick: () => void }) => (
    <button onClick={onClick}>remove</button>
  ),
}));
jest.mock('../../common/tables', () => ({
  // Render the actions of the first row only.
  TableBasicManageExpandedItems: ({
    items,
    columns,
  }: {
    items: object[];
    columns: { actions?: { render: (item: object) => React.ReactNode }[] }[];
  }) => <>{columns[1].actions?.[0].render(items[0])}</>,
}));
jest.mock('../../../react-services/common-services', () => {
  const handleError = jest.fn();
  return { getErrorOrchestrator: () => ({ handleError }) };
});

const renderRow = (policy: object) =>
  render(<ExpandedTableRow item={{ policy }} />);

const listItemsIn = (testSubj: string) => {
  const list = document.querySelector<HTMLElement>(
    `[data-test-subj="${testSubj}"]`,
  );
  if (!list) {
    throw new Error(`No element with data-test-subj="${testSubj}"`);
  }
  return within(list)
    .getAllByRole('listitem')
    .map(item => item.textContent);
};

describe('ExpandedTableRow', () => {
  it('lists each policy action on its own line', () => {
    renderRow({
      actions: ['agent:read', 'agent:delete', 'agent:restart'],
      resources: ['agent:id:*'],
      effect: 'allow',
    });

    expect(listItemsIn('policyDetailsActions')).toEqual([
      'agent:read',
      'agent:delete',
      'agent:restart',
    ]);
  });

  it('lists each policy resource on its own line', () => {
    renderRow({
      actions: ['group:read'],
      resources: ['group:id:*', 'agent:group:default'],
      effect: 'deny',
    });

    expect(listItemsIn('policyDetailsResources')).toEqual([
      'group:id:*',
      'agent:group:default',
    ]);
  });

  it('lists a single value and keeps the effect as text', () => {
    renderRow({
      actions: ['cluster:status'],
      resources: ['*:*:*'],
      effect: 'allow',
    });

    expect(listItemsIn('policyDetailsActions')).toEqual(['cluster:status']);
    expect(listItemsIn('policyDetailsResources')).toEqual(['*:*:*']);
    expect(screen.getByText('allow')).toBeTruthy();
  });
});

describe('EditRolesTable', () => {
  beforeEach(() => jest.clearAllMocks());

  it('shows the error when removing a policy fails', async () => {
    (WzRequest.apiReq as jest.Mock).mockRejectedValueOnce(
      new Error('Forbidden'),
    );
    const onChange = jest.fn();
    render(
      <EditRolesTable
        policies={[{ id: 7, label: 'policy' }]}
        role={{ id: 3, name: 'role', policies: [7] }}
        onChange={onChange}
        isDisabled={false}
        loading={false}
      />,
    );

    fireEvent.click(screen.getByText('remove'));

    await waitFor(() =>
      expect(getErrorOrchestrator().handleError).toHaveBeenCalled(),
    );
    expect(ErrorHandler.info).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });
});
