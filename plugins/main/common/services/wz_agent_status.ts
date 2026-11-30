import {
  AGENT_STATUS_CODE,
  UI_COLOR_AGENT_STATUS,
  UI_LABEL_NAME_AGENT_STATUS,
  UI_DESCRIPTION_AGENT_STATUS,
  API_NAME_AGENT_STATUS,
} from '../constants';

export type TAgentStatus =
  (typeof API_NAME_AGENT_STATUS)[keyof typeof API_NAME_AGENT_STATUS];

type TAgentStatusColor =
  (typeof UI_COLOR_AGENT_STATUS)[keyof typeof UI_COLOR_AGENT_STATUS];
type TAgentStatusLabel =
  (typeof UI_LABEL_NAME_AGENT_STATUS)[keyof typeof UI_LABEL_NAME_AGENT_STATUS];

export function agentStatusColorByAgentStatus(
  status: TAgentStatus,
): TAgentStatusColor {
  return UI_COLOR_AGENT_STATUS[status] || UI_COLOR_AGENT_STATUS.default;
}

export function agentStatusLabelByAgentStatus(
  status: TAgentStatus,
): TAgentStatusLabel {
  return (
    UI_LABEL_NAME_AGENT_STATUS[status] || UI_LABEL_NAME_AGENT_STATUS.default
  );
}

export function agentStatusDescriptionByAgentStatus(
  status: TAgentStatus,
): string | undefined {
  return UI_DESCRIPTION_AGENT_STATUS[status];
}

/** Status codes that tell why an agent is disconnected, in display order. */
export const DISCONNECTION_REASON_CODES = [1, 2, 3, 4, 5, 6] as const;

/** Groups the disconnected agents whose status code is unknown or missing. */
export const DISCONNECTION_REASON_OTHER = 'other';

export type TDisconnectionReason =
  | (typeof DISCONNECTION_REASON_CODES)[number]
  | typeof DISCONNECTION_REASON_OTHER;

/** Number of disconnected agents of a disconnection reason. */
export interface DisconnectionReasonCount {
  reason: TDisconnectionReason;
  count: number;
}

/** Disconnection reason of a status code, `other` for an unknown or missing code. */
export function agentDisconnectionReasonByStatusCode(
  statusCode: unknown,
): TDisconnectionReason {
  return (
    DISCONNECTION_REASON_CODES.find(code => code === statusCode) ??
    DISCONNECTION_REASON_OTHER
  );
}

function statusCodeEntry(reason: TDisconnectionReason) {
  return AGENT_STATUS_CODE.find(({ STATUS_CODE }) => STATUS_CODE === reason);
}

/** Short label of a disconnection reason, `Disconnected` for `other`. */
export function agentDisconnectionReasonLabel(
  reason: TDisconnectionReason,
): string {
  return (
    statusCodeEntry(reason)?.STATUS_LABEL ??
    agentStatusLabelByAgentStatus(API_NAME_AGENT_STATUS.DISCONNECTED)
  );
}

/** Description of a disconnection reason, the disconnected status one for `other`. */
export function agentDisconnectionReasonDescription(
  reason: TDisconnectionReason,
): string | undefined {
  return (
    statusCodeEntry(reason)?.STATUS_DESCRIPTION ??
    agentStatusDescriptionByAgentStatus(API_NAME_AGENT_STATUS.DISCONNECTED)
  );
}

/** Server API query (`q`) that lists the disconnected agents of a reason. */
export function agentDisconnectionReasonQuery(
  reason: TDisconnectionReason,
): string {
  const statusQuery = `status=${API_NAME_AGENT_STATUS.DISCONNECTED}`;
  if (reason === DISCONNECTION_REASON_OTHER) {
    return [
      statusQuery,
      ...DISCONNECTION_REASON_CODES.map(code => `status_code!=${code}`),
    ].join(';');
  }
  return `${statusQuery};status_code=${reason}`;
}
