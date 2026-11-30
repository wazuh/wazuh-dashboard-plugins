import { WzRequest } from '../../../react-services/wz-request';
import { API_NAME_AGENT_STATUS } from '../../../../common/constants';
import {
  agentDisconnectionReasonByStatusCode,
  DISCONNECTION_REASON_CODES,
  DISCONNECTION_REASON_OTHER,
  DisconnectionReasonCount,
  TDisconnectionReason,
} from '../../../../common/services/wz_agent_status';

interface StatusCodeCount {
  status_code?: unknown;
  count?: number;
}

const REASON_ORDER: TDisconnectionReason[] = [
  ...DISCONNECTION_REASON_CODES,
  DISCONNECTION_REASON_OTHER,
];

/**
 * Groups the distinct status codes of the disconnected agents by reason, in display order and
 * without the reasons that have no agents. Unknown or missing codes go to `other`.
 */
export const mapDisconnectedAgentsByReason = (
  items: StatusCodeCount[],
): DisconnectionReasonCount[] => {
  const countByReason = new Map<TDisconnectionReason, number>();
  for (const item of items) {
    const reason = agentDisconnectionReasonByStatusCode(item.status_code);
    countByReason.set(
      reason,
      (countByReason.get(reason) ?? 0) + (item.count ?? 0),
    );
  }
  return REASON_ORDER.map(reason => ({
    reason,
    count: countByReason.get(reason) ?? 0,
  })).filter(({ count }) => count > 0);
};

/**
 * Number of disconnected agents per disconnection reason (status code). It needs the same
 * permission (`agent:read`) as the agents summaries. Returns `null` when the counts can't be
 * got, so the callers keep a single disconnected entry.
 */
export const getDisconnectedAgentsByReason = async (): Promise<
  DisconnectionReasonCount[] | null
> => {
  try {
    const response = await WzRequest.apiReq('GET', '/agents/stats/distinct', {
      params: {
        fields: 'status_code',
        q: `status=${API_NAME_AGENT_STATUS.DISCONNECTED}`,
      },
    });
    const items = response?.data?.data?.affected_items;
    return Array.isArray(items) ? mapDisconnectedAgentsByReason(items) : null;
  } catch {
    return null;
  }
};
