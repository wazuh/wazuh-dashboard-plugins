/* eslint-disable */
import {
  API_NAME_AGENT_STATUS,
  UI_LOGGER_LEVELS,
  UI_ORDER_AGENT_STATUS,
} from '../../../../common/constants';
import { getErrorOrchestrator } from '../../../react-services/common-services';
import { UI_ERROR_SEVERITIES } from '../../../react-services/error-orchestrator/types';
import { i18n } from '@osd/i18n';
import { WzRequest } from '../../../react-services/wz-request';
import { getColorPaletteByIndex } from './get-color-palette-by-index';
import {
  agentDisconnectionReasonDescription,
  agentDisconnectionReasonLabel,
  agentStatusDescriptionByAgentStatus,
  agentStatusLabelByAgentStatus,
  TDisconnectionReason,
} from '../../../../common/services/wz_agent_status';
import {
  HOME_OVERVIEW_AGENT_STATUS_COLOR,
  HOME_OVERVIEW_DISCONNECTION_REASON_COLOR,
} from '../../common/welcome/home-overview/lib/theme-colors';
import { getDisconnectedAgentsByReason } from './get-disconnected-agents-by-reason';

/* eslint-enable */
export interface IAgentsSummaryResponse {
  status: {
    active: number;
    disconnected: number;
    never_connected: number;
    pending: number;
  };
  os: {
    [key: string]: number;
  };
  groups: {
    [key: string]: number;
  };
}

interface AgentDataItem {
  label: string;
  value: number;
  color: string;
  status?: string;
  /** Disconnection reason of a disconnected agents entry */
  reason?: TDisconnectionReason;
  description?: string;
}

interface AgentsInfoResult {
  osData: AgentDataItem[];
  groupsData: AgentDataItem[];
  statusData: AgentDataItem[];
}

export const getAgentsInfo = async (): Promise<AgentsInfoResult> => {
  const DEFAULT_COUNT = 1;
  const agentsInfoEmpty: AgentsInfoResult = {
    osData: [],
    groupsData: [],
    statusData: [],
  };

  try {
    const apiResponse = await WzRequest.apiReq('GET', '/agents/summary', {});
    const agentSummaryData = apiResponse?.data?.data as IAgentsSummaryResponse;

    if (!agentSummaryData) {
      return agentsInfoEmpty;
    }

    const osData: AgentDataItem[] = [];
    const groupsData: AgentDataItem[] = [];

    const AGENT_STATUS = UI_ORDER_AGENT_STATUS.map(agentStatus => ({
      status: agentStatus,
      label: agentStatusLabelByAgentStatus(agentStatus),
      description: agentStatusDescriptionByAgentStatus(agentStatus),
      color: HOME_OVERVIEW_AGENT_STATUS_COLOR[agentStatus],
    }));

    Object.entries(agentSummaryData.os || {}).forEach(
      ([osName, count], index) => {
        osData.push({
          label: osName,
          value: count ?? DEFAULT_COUNT,
          color: getColorPaletteByIndex(index),
        });
      },
    );

    Object.entries(agentSummaryData.groups || {}).forEach(
      ([groupName, count], index) => {
        groupsData.push({
          label: groupName,
          value: count ?? DEFAULT_COUNT,
          color: getColorPaletteByIndex(index),
        });
      },
    );

    const statusData: AgentDataItem[] = AGENT_STATUS.map(item => ({
      ...item,
      value: agentSummaryData.status?.[item.status] ?? 0,
    }));

    // Split the disconnected agents by reason; keep a single entry if the counts can't be got
    const disconnectedIndex = statusData.findIndex(
      item => item.status === API_NAME_AGENT_STATUS.DISCONNECTED,
    );
    if (statusData[disconnectedIndex]?.value) {
      const reasons = await getDisconnectedAgentsByReason();
      if (reasons?.length) {
        statusData.splice(
          disconnectedIndex,
          1,
          ...reasons.map(({ reason, count }) => ({
            status: API_NAME_AGENT_STATUS.DISCONNECTED,
            reason,
            label: agentDisconnectionReasonLabel(reason),
            description: agentDisconnectionReasonDescription(reason),
            color: HOME_OVERVIEW_DISCONNECTION_REASON_COLOR[reason],
            value: count,
          })),
        );
      }
    }

    return {
      osData: osData.sort((a, b) => b.value - a.value).slice(0, 5),
      groupsData: groupsData.sort((a, b) => b.value - a.value).slice(0, 5),
      statusData,
    };
  } catch (error) {
    const options = {
      context: 'EndpointsSummary.getSummary',
      level: UI_LOGGER_LEVELS.ERROR,
      severity: UI_ERROR_SEVERITIES.BUSINESS,
      store: true,
      error: {
        error: error,
        message: error?.message || error,
        title: i18n.translate('wazuh.endpointsSummary.agentsInfo.errorTitle', {
          defaultMessage: 'Could not get agents info',
        }),
      },
    };
    getErrorOrchestrator().handleError(options);
    return agentsInfoEmpty;
  }
};
