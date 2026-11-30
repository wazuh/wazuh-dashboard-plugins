/* eslint-disable */
import { getAgentsInfo } from './get-agents-info';
import { WzRequest } from '../../../react-services/wz-request';
import { getColorPaletteByIndex } from './get-color-palette-by-index';
import { getErrorOrchestrator } from '../../../react-services/common-services';
import { UI_LOGGER_LEVELS } from '../../../../common/constants';
import { UI_ERROR_SEVERITIES } from '../../../react-services/error-orchestrator/types';
import {
  agentStatusDescriptionByAgentStatus,
  agentStatusLabelByAgentStatus,
} from '../../../../common/services/wz_agent_status';
import {
  HOME_OVERVIEW_AGENT_STATUS_COLOR,
  HOME_OVERVIEW_DISCONNECTION_REASON_COLOR,
} from '../../common/welcome/home-overview/lib/theme-colors';
import { getDisconnectedAgentsByReason } from './get-disconnected-agents-by-reason';

jest.mock('../../../react-services/wz-request', () => ({
  WzRequest: {
    apiReq: jest.fn(),
  },
}));

jest.mock('./get-color-palette-by-index', () => ({
  getColorPaletteByIndex: jest.fn(),
}));

jest.mock('../../../react-services/common-services', () => ({
  getErrorOrchestrator: jest.fn(),
}));

jest.mock('../../../../common/services/wz_agent_status', () => ({
  agentStatusLabelByAgentStatus: jest.fn(),
  agentStatusDescriptionByAgentStatus: jest.fn(),
  agentDisconnectionReasonLabel: (reason: unknown) => `reason ${reason}`,
  agentDisconnectionReasonDescription: (reason: unknown) =>
    `reason ${reason} description`,
}));

jest.mock('./get-disconnected-agents-by-reason', () => ({
  getDisconnectedAgentsByReason: jest.fn(),
}));

describe('getAgents', () => {
  it('should return grouped data', async () => {
    const responseData = {
      data: {
        data: {
          status: {
            active: 24,
            disconnected: 0,
            never_connected: 11,
            pending: 15,
          },
          os: {
            debian: 45,
            ubuntu: 4,
            windows: 1,
          },
          groups: {
            default: 1,
            test: 2,
            test2: 3,
          },
        },
        error: 0,
      },
    };
    const expectedGroupedData = {
      osData: [
        { label: 'debian', value: 45, color: 'mockColor1' },
        { label: 'ubuntu', value: 4, color: 'mockColor2' },
        { label: 'windows', value: 1, color: 'mockColor3' },
      ],
      groupsData: [
        { label: 'test2', value: 3, color: 'mockColor3' },
        { label: 'test', value: 2, color: 'mockColor2' },
        { label: 'default', value: 1, color: 'mockColor1' },
      ],
      statusData: [
        {
          status: 'active',
          label: 'ACTIVE',
          description: 'active description',
          value: 24,
          color: HOME_OVERVIEW_AGENT_STATUS_COLOR.active,
        },
        {
          status: 'disconnected',
          label: 'DISCONNECTED',
          description: 'disconnected description',
          value: 0,
          color: HOME_OVERVIEW_AGENT_STATUS_COLOR.disconnected,
        },
        {
          status: 'pending',
          label: 'PENDING',
          description: 'pending description',
          value: 15,
          color: HOME_OVERVIEW_AGENT_STATUS_COLOR.pending,
        },
        {
          status: 'never_connected',
          label: 'NEVER_CONNECTED',
          description: 'never_connected description',
          value: 11,
          color: HOME_OVERVIEW_AGENT_STATUS_COLOR.never_connected,
        },
      ],
    };

    (WzRequest.apiReq as jest.Mock).mockResolvedValue(responseData);

    (agentStatusLabelByAgentStatus as jest.Mock).mockImplementation(
      (label: string) => {
        return label.toUpperCase();
      },
    );

    (agentStatusDescriptionByAgentStatus as jest.Mock).mockImplementation(
      (status: string) => `${status} description`,
    );

    (getColorPaletteByIndex as jest.Mock).mockImplementation(
      (index: number) => {
        return `mockColor${index + 1}`;
      },
    );

    const groupedData = await getAgentsInfo();

    expect(groupedData).toEqual(expectedGroupedData);
    // No disconnected agents, no breakdown request
    expect(getDisconnectedAgentsByReason).not.toHaveBeenCalled();
  });

  describe('disconnected agents', () => {
    const summary = {
      data: {
        data: {
          status: {
            active: 2,
            disconnected: 5,
            never_connected: 0,
            pending: 0,
          },
          os: {},
          groups: {},
        },
      },
    };

    beforeEach(() => {
      jest.clearAllMocks();
      (WzRequest.apiReq as jest.Mock).mockResolvedValue(summary);
      (agentStatusLabelByAgentStatus as jest.Mock).mockImplementation(
        (label: string) => label.toUpperCase(),
      );
      (agentStatusDescriptionByAgentStatus as jest.Mock).mockImplementation(
        (status: string) => `${status} description`,
      );
    });

    it('splits the disconnected entry by reason', async () => {
      (getDisconnectedAgentsByReason as jest.Mock).mockResolvedValue([
        { reason: 3, count: 2 },
        { reason: 6, count: 2 },
        { reason: 'other', count: 1 },
      ]);

      const { statusData } = await getAgentsInfo();

      expect(statusData.map(({ label, value }) => [label, value])).toEqual([
        ['ACTIVE', 2],
        ['reason 3', 2],
        ['reason 6', 2],
        ['reason other', 1],
        ['PENDING', 0],
        ['NEVER_CONNECTED', 0],
      ]);
      expect(statusData[2]).toEqual({
        status: 'disconnected',
        reason: 6,
        label: 'reason 6',
        description: 'reason 6 description',
        color: HOME_OVERVIEW_DISCONNECTION_REASON_COLOR[6],
        value: 2,
      });
    });

    it('keeps a single disconnected entry without the breakdown', async () => {
      (getDisconnectedAgentsByReason as jest.Mock).mockResolvedValue(null);

      const { statusData } = await getAgentsInfo();

      expect(statusData[1]).toEqual({
        status: 'disconnected',
        label: 'DISCONNECTED',
        description: 'disconnected description',
        color: HOME_OVERVIEW_AGENT_STATUS_COLOR.disconnected,
        value: 5,
      });
    });
  });

  it('should handle error', async () => {
    const mockError = new Error('Mock error');

    (WzRequest.apiReq as jest.Mock).mockRejectedValue(mockError);

    const mockHandleError = jest.fn();
    (getErrorOrchestrator as jest.Mock).mockReturnValue({
      handleError: mockHandleError,
    });

    const groupedData = await getAgentsInfo();

    expect(groupedData).toEqual({
      osData: [],
      groupsData: [],
      statusData: [],
    });
    expect(mockHandleError).toHaveBeenCalledWith({
      context: 'EndpointsSummary.getSummary',
      level: UI_LOGGER_LEVELS.ERROR,
      severity: UI_ERROR_SEVERITIES.BUSINESS,
      store: true,
      error: {
        error: mockError,
        message: mockError.message || mockError,
        title: 'Could not get agents info',
      },
    });
  });
});
