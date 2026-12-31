import IApiResponse from '../../../react-services/interfaces/api-response.interface';
import { WzRequest } from '../../../react-services/wz-request';

export interface AgentOption {
  id: string;
  name: string;
}

const MAX_AGENTS = 50;

/** Agents whose id or name contains the text. */
export const searchAgents = async (text: string): Promise<AgentOption[]> => {
  const response = (await WzRequest.apiReq('GET', '/agents', {
    params: {
      limit: MAX_AGENTS,
      select: 'id,name',
      sort: '+name',
      ...(text ? { search: text } : {}),
    },
  })) as IApiResponse<AgentOption>;
  return response?.data?.data?.affected_items ?? [];
};
