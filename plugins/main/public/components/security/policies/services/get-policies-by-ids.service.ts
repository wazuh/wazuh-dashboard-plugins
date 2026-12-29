import { WzRequest } from '../../../../react-services/wz-request';
import IApiResponse from '../../../../react-services/interfaces/api-response.interface';
import { AgentPolicy } from '../../services/agent-read-limit';

interface PolicyItem {
  id: number;
  name: string;
  policy: AgentPolicy;
}

/** The result omits the policies that don't exist or that the user can't read. */
const GetPoliciesByIdsService = async (
  ids: number[],
): Promise<PolicyItem[]> => {
  const response = (await WzRequest.apiReq('GET', '/security/policies', {
    params: {
      // eslint-disable-next-line camelcase -- query parameter of the API
      policy_ids: ids.join(','),
      limit: ids.length,
    },
  })) as IApiResponse<PolicyItem>;

  return response?.data?.data?.affected_items ?? [];
};

export default GetPoliciesByIdsService;
