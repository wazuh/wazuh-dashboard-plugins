import {
  agentDisconnectionReasonByStatusCode,
  agentDisconnectionReasonDescription,
  agentDisconnectionReasonLabel,
  agentDisconnectionReasonQuery,
  DISCONNECTION_REASON_CODES,
  DISCONNECTION_REASON_OTHER,
} from './wz_agent_status';

describe('agent disconnection reasons', () => {
  it.each([
    [1, 'Invalid version', 'Invalid agent version'],
    [2, 'Version error', 'Error retrieving version'],
    [3, 'Stopped', 'Shutdown message received'],
    [4, 'No keepalive', 'Disconnected because no keepalive received'],
    [5, 'Manager reset', 'Connection reset by manager'],
    [6, 'Connection closed', 'Connection closed without a shutdown message'],
  ] as const)('maps status code %s', (code, label, description) => {
    const reason = agentDisconnectionReasonByStatusCode(code);
    expect(reason).toBe(code);
    expect(agentDisconnectionReasonLabel(reason)).toBe(label);
    expect(agentDisconnectionReasonDescription(reason)).toBe(description);
  });

  it.each([0, 7, undefined, null, '4'])(
    'groups the status code %s as other',
    statusCode => {
      expect(agentDisconnectionReasonByStatusCode(statusCode)).toBe(
        DISCONNECTION_REASON_OTHER,
      );
    },
  );

  it('labels the other reason as disconnected', () => {
    expect(agentDisconnectionReasonLabel(DISCONNECTION_REASON_OTHER)).toBe(
      'Disconnected',
    );
    expect(
      agentDisconnectionReasonDescription(DISCONNECTION_REASON_OTHER),
    ).toBeTruthy();
  });

  it('builds the query of a reason', () => {
    expect(agentDisconnectionReasonQuery(6)).toBe(
      'status=disconnected;status_code=6',
    );
  });

  it('builds the query of the other reason excluding every known code', () => {
    expect(agentDisconnectionReasonQuery(DISCONNECTION_REASON_OTHER)).toBe(
      [
        'status=disconnected',
        ...DISCONNECTION_REASON_CODES.map(code => `status_code!=${code}`),
      ].join(';'),
    );
  });
});
