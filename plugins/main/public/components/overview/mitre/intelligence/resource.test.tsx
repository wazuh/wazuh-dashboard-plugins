// The server API fields are snake_case
/* eslint-disable camelcase */
import React from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import { WzRequest } from '../../../../react-services';
import { ModuleMitreAttackIntelligenceResource } from './resource';

type TableProps = {
  actionButtons?: React.ReactNode;
  reload?: number;
  fetchData: (
    params: Record<string, unknown>,
    context: { endpoint: string },
  ) => Promise<unknown>;
};

let mockTableProps: TableProps;

jest.mock('../../../../components/common/tables', () => ({
  TableWzAPI: (props: TableProps) => {
    mockTableProps = props;
    return <div>{props.actionButtons}</div>;
  },
}));
jest.mock('../../../../react-services', () => ({
  WzRequest: { apiReq: jest.fn() },
}));
jest.mock('../../../../react-services/common-services', () => ({
  getErrorOrchestrator: () => ({ handleError: jest.fn() }),
}));
jest.mock('../../../../react-services/navigation-service', () => {
  const instance = {
    getParams: () => new URLSearchParams(),
    updateAndNavigateSearchParams: jest.fn(),
  };
  return { __esModule: true, default: { getInstance: () => instance } };
});
jest.mock('../../../router-search', () => ({
  Route: () => null,
  Switch: () => null,
}));
jest.mock('./resource_detail_flyout', () => ({
  ModuleMitreAttackIntelligenceFlyout: () => null,
}));

const apiReq = WzRequest.apiReq as jest.Mock;

const bySubj = (subj: string) =>
  document.querySelector(`[data-test-subj="${subj}"]`);

const renderResource = (hasObsoleteObjects: boolean) =>
  render(
    <ModuleMitreAttackIntelligenceResource
      label='Groups'
      searchBar={{ wql: { options: {}, suggestions: {} } }}
      apiEndpoint='/mitre/groups'
      tableColumnsCreator={() => []}
      initialSortingField='name'
      resourceFilters={{}}
      hasObsoleteObjects={hasObsoleteObjects}
    />,
  );

const fetchWith = (params: Record<string, unknown>) =>
  act(() => mockTableProps.fetchData(params, { endpoint: '/mitre/groups' }));

describe('ModuleMitreAttackIntelligenceResource', () => {
  beforeEach(() => {
    apiReq.mockReset();
    apiReq.mockResolvedValue({
      data: { data: { affected_items: [], total_affected_items: 0 } },
    });
  });

  it('hides deprecated and revoked objects by default', async () => {
    renderResource(true);

    expect(
      bySubj('mitreIntelligenceShowObsoleteButton')?.getAttribute(
        'aria-pressed',
      ),
    ).toBe('false');
    await fetchWith({ q: 'name~apt', limit: 10, offset: 0 });
    expect(apiReq).toHaveBeenLastCalledWith('GET', '/mitre/groups', {
      params: {
        q: 'name~apt;deprecated=false;revoked_by=null',
        limit: 10,
        offset: 0,
      },
    });
  });

  it('shows them when the button is on, and reloads the table', async () => {
    renderResource(true);
    const reload = mockTableProps.reload;

    fireEvent.click(bySubj('mitreIntelligenceShowObsoleteButton')!);
    expect(
      bySubj('mitreIntelligenceShowObsoleteButton')?.getAttribute(
        'aria-pressed',
      ),
    ).toBe('true');
    expect(mockTableProps.reload).not.toBe(reload);

    await fetchWith({ limit: 10, offset: 0 });
    expect(apiReq).toHaveBeenLastCalledWith('GET', '/mitre/groups', {
      params: { limit: 10, offset: 0 },
    });
  });

  it('has no button and no filter for a resource without obsolete objects', async () => {
    renderResource(false);

    expect(bySubj('mitreIntelligenceShowObsoleteButton')).toBe(null);
    await fetchWith({ limit: 10, offset: 0 });
    expect(apiReq).toHaveBeenLastCalledWith('GET', '/mitre/groups', {
      params: { limit: 10, offset: 0 },
    });
  });

  it('returns the items and the total of the response', async () => {
    apiReq.mockResolvedValue({
      data: {
        data: { affected_items: [{ name: 'APT1' }], total_affected_items: 1 },
      },
    });
    renderResource(true);

    await expect(
      mockTableProps.fetchData({}, { endpoint: '/mitre/groups' }),
    ).resolves.toEqual({
      affected_items: [{ name: 'APT1' }],
      total_affected_items: 1,
    });
  });
});
