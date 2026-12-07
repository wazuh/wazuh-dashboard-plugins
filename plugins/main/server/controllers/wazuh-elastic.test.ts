import { WazuhElasticCtrl } from './wazuh-elastic';

type UpdateCaseParameters = Parameters<WazuhElasticCtrl['updateFindingsCase']>;
type Context = UpdateCaseParameters[0];
type Request = UpdateCaseParameters[1];
type Response = UpdateCaseParameters[2];

const STATE_INDEX = 'wazuh-states-inventory-packages-a';
const DOCUMENT_ID = 'agent-001_curl';

const conflictItem = {
  errors: true,
  items: [
    {
      status: 409,
      error: {
        type: 'version_conflict_engine_exception',
        reason: '[agent-001_curl]: version conflict',
      },
    },
  ],
};

const makeContext = (request: jest.Mock) =>
  ({
    wazuh: {
      logger: { error: jest.fn(), warn: jest.fn() },
      security: {
        getCurrentUser: jest.fn().mockResolvedValue({ username: 'admin' }),
      },
    },
    core: {
      opensearch: {
        client: { asCurrentUser: { transport: { request } } },
      },
    },
  } as unknown as Context);

const makeResponse = () => ({
  ok: jest.fn(({ body }) => ({ statusCode: 200, body })),
  custom: jest.fn(({ statusCode, body }) => ({ statusCode, body })),
});

const makeRequest = (index: string, body: Record<string, unknown> = {}) =>
  ({ params: { index, documentId: DOCUMENT_ID }, body } as unknown as Request);

const getDocument = (caseData?: Record<string, unknown>) => ({
  body: { _source: { wazuh: caseData ? { case: caseData } : {} } },
});

describe('WazuhElasticCtrl case of a state document', () => {
  const ctrl = new WazuhElasticCtrl();

  it('reads the case of a state document', async () => {
    const request = jest
      .fn()
      .mockResolvedValue(getDocument({ status: 'active', title: 'curl' }));
    const response = makeResponse();

    await ctrl.getFindingsCase(
      makeContext(request),
      makeRequest(STATE_INDEX),
      response as unknown as Response,
    );

    expect(request).toHaveBeenCalledWith({
      method: 'GET',
      path: `/${STATE_INDEX}/_doc/${DOCUMENT_ID}`,
    });
    expect(response.ok).toHaveBeenCalledWith({
      body: { case: { status: 'active', title: 'curl' }, username: 'admin' },
    });
  });

  it.each([
    'wazuh-findings-v5-security',
    '.ds-wazuh-findings-v5-000001',
    'wazuh-states-fim-files',
    'wazuh-states-fim-registry-keys-sample',
    'wazuh-states-sca',
    'wazuh-states-inventory-packages-a',
    'wazuh-states-vulnerabilities',
  ])('accepts the case of %s', async index => {
    const request = jest.fn().mockResolvedValue(getDocument());
    const response = makeResponse();

    await ctrl.getFindingsCase(
      makeContext(request),
      makeRequest(index),
      response as unknown as Response,
    );

    expect(request).toHaveBeenCalled();
    expect(response.ok).toHaveBeenCalled();
  });

  it.each([
    'wazuh-states-agent-config',
    'wazuh-states-fim-files*',
    'wazuh-states-fim-files,wazuh-states-sca',
    'wazuh-events-v5-system',
    '.opendistro_security',
  ])('rejects the case of %s', async index => {
    const request = jest.fn();
    const response = makeResponse();

    await ctrl.updateFindingsCase(
      makeContext(request),
      makeRequest(index, { status: 'active' }),
      response as unknown as Response,
    );

    expect(request).not.toHaveBeenCalled();
    expect(response.custom).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 400 }),
    );
  });

  it('writes the case through the indexer case endpoint', async () => {
    const request = jest
      .fn()
      .mockResolvedValueOnce(getDocument())
      .mockResolvedValueOnce({ body: { errors: false } });
    const response = makeResponse();

    await ctrl.updateFindingsCase(
      makeContext(request),
      makeRequest(STATE_INDEX, { status: 'acknowledged', title: 'curl' }),
      response as unknown as Response,
    );

    expect(request).toHaveBeenLastCalledWith({
      method: 'PUT',
      path: '/_plugins/_security_analytics/findings/_update',
      body: {
        findings: [
          {
            _id: DOCUMENT_ID,
            _index: STATE_INDEX,
            case: expect.objectContaining({
              status: 'acknowledged',
              title: 'curl',
              user: { name: 'admin' },
            }),
          },
        ],
      },
    });
    expect(response.ok).toHaveBeenCalledWith({
      body: expect.objectContaining({
        case: expect.objectContaining({ status: 'acknowledged' }),
      }),
    });
  });

  it('reports a save that conflicts with a manager write as not applied', async () => {
    const request = jest
      .fn()
      .mockResolvedValueOnce(getDocument({ status: 'active' }))
      .mockResolvedValueOnce({ body: conflictItem });
    const response = makeResponse();

    await ctrl.updateFindingsCase(
      makeContext(request),
      makeRequest(STATE_INDEX, { status: 'completed' }),
      response as unknown as Response,
    );

    expect(response.ok).not.toHaveBeenCalled();
    expect(response.custom).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 400 }),
    );
  });

  it('cleans the case retrying conflicts with manager writes', async () => {
    const request = jest.fn().mockResolvedValue({ body: {} });
    const response = makeResponse();

    await ctrl.cleanFindingsCase(
      makeContext(request),
      makeRequest(STATE_INDEX),
      response as unknown as Response,
    );

    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        path: `/${STATE_INDEX}/_update/${DOCUMENT_ID}?retry_on_conflict=3`,
      }),
    );
    expect(response.ok).toHaveBeenCalledWith({
      body: { message: 'Case cleaned successfully', case: null },
    });
  });
});
