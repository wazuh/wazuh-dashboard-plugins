import React from 'react';
import { render } from '@testing-library/react';
import { AgentSelectionTable } from './agents-selection-table';
import { WzRequest } from '../../../../react-services/wz-request';

type ValueSuggestions = (
  currentValue: string,
  options: { field: string },
) => Promise<{ label: string }[]>;

interface SearchBarWQL {
  suggestions: { value: ValueSuggestions };
}

let mockSearchBarWQL: SearchBarWQL | undefined;

jest.mock('../../../../react-services/wz-request', () => ({
  WzRequest: { apiReq: jest.fn() },
}));

jest.mock('../../../../components/common/tables', () => ({
  TableWzAPI: ({ searchBarWQL }: { searchBarWQL: SearchBarWQL }) => {
    mockSearchBarWQL = searchBarWQL;
    return null;
  },
}));

jest.mock(
  '../../../../components/wz-agent-selector/wz-agent-selector-service',
  () => ({
    PinnedAgentManager: jest.fn().mockImplementation(() => ({
      getPinnedAgent: () => undefined,
      pinAgent: jest.fn(),
      unPinAgent: jest.fn(),
    })),
  }),
);

jest.mock('../../../../react-services/common-services', () => ({
  getErrorOrchestrator: () => ({ handleError: jest.fn() }),
}));

jest.mock('../../../../react-services', () => ({
  getAgentOSType: () => 'linux',
}));

const mockApiReq = WzRequest.apiReq as jest.Mock;

const getValueSuggestions = (): ValueSuggestions => {
  render(<AgentSelectionTable closeAgentModal={jest.fn()} />);
  return mockSearchBarWQL!.suggestions.value;
};

describe('AgentSelectionTable value suggestions', () => {
  beforeEach(() => {
    mockApiReq.mockReset();
    mockApiReq.mockResolvedValue({
      // eslint-disable-next-line camelcase -- the server API response uses snake_case
      data: { data: { affected_items: [{ id: '001' }, { id: '002' }] } },
    });
  });

  it('filters the suggestions with a query the server API accepts', async () => {
    const suggestions = await getValueSuggestions()('00', { field: 'id' });

    expect(mockApiReq).toHaveBeenCalledWith('GET', '/agents', {
      params: expect.objectContaining({
        distinct: true,
        select: 'id',
        sort: '+id',
        q: 'id~00',
      }),
    });
    expect(suggestions).toEqual([{ label: '001' }, { label: '002' }]);
  });

  it('sends an empty query before the user types', async () => {
    await getValueSuggestions()('', { field: 'name' });

    expect(mockApiReq).toHaveBeenCalledWith('GET', '/agents', {
      params: expect.objectContaining({ select: 'name', q: '' }),
    });
  });
});
