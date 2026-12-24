/* eslint-disable camelcase -- the manager API responses are snake_case */
import {
  fetchManagerConfiguration,
  isRestartingNotice,
  restartNodeSelected,
  saveManagerConfiguration,
  validateClusterConfiguration,
} from './wz-fetch';
import { WzRequest } from '../../../../../../react-services/wz-request';

jest.mock('../../../../../../react-services/wz-request', () => ({
  WzRequest: { apiReq: jest.fn() },
}));

jest.mock('../../../../../../../common/utils', () => ({
  ...jest.requireActual('../../../../../../../common/utils'),
  delayAsPromise: jest.fn(() => Promise.resolve()),
}));

describe('manager configuration file', () => {
  const YAML = '# Kept as it is\nauth:\n  port: 1515\n';

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('reads the file as it is written', async () => {
    WzRequest.apiReq.mockResolvedValueOnce({ data: YAML });

    await expect(fetchManagerConfiguration('node01')).resolves.toBe(YAML);
    expect(WzRequest.apiReq).toHaveBeenCalledWith(
      'GET',
      '/cluster/node01/configuration',
      { params: { raw: true } },
    );
  });

  it('rejects an answer that is not the text of the file', async () => {
    WzRequest.apiReq.mockResolvedValueOnce({ data: { data: {} } });

    await expect(fetchManagerConfiguration('node01')).rejects.toThrow(
      'Could not fetch configuration file',
    );
  });

  it('sends the text unchanged', async () => {
    WzRequest.apiReq.mockResolvedValueOnce({});

    await saveManagerConfiguration('node01', YAML);

    expect(WzRequest.apiReq).toHaveBeenCalledTimes(1);
    expect(WzRequest.apiReq).toHaveBeenCalledWith(
      'PUT',
      '/cluster/node01/configuration',
      { body: YAML, origin: 'raw' },
    );
  });

  it('propagates why the manager rejects the file', async () => {
    WzRequest.apiReq.mockRejectedValueOnce(new Error('anchors not allowed'));

    await expect(saveManagerConfiguration('node01', YAML)).rejects.toThrow(
      'anchors not allowed',
    );
  });

  it('validates the configuration of the cluster', async () => {
    WzRequest.apiReq.mockRejectedValueOnce(new Error('node02 is not valid'));

    await expect(validateClusterConfiguration()).rejects.toThrow(
      'node02 is not valid',
    );
    expect(WzRequest.apiReq).toHaveBeenCalledWith(
      'GET',
      '/cluster/configuration/validation',
      {},
    );
  });
});

describe('isRestartingNotice', () => {
  const runningDaemons = {
    'wazuh-manager-modulesd': { running: true },
    'wazuh-manager-db': { running: true },
    'wazuh-manager-clusterd': { running: true },
  };

  // validation, restart, local node info, daemons status
  const mockRestart = () =>
    WzRequest.apiReq
      .mockResolvedValueOnce({ status: 200 })
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({
        data: { data: { affected_items: [{ node: 'node01' }] } },
      })
      .mockResolvedValueOnce({
        data: { data: { affected_items: [runningDaemons] } },
      });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('recognizes the notice shown while a node restarts', async () => {
    mockRestart();
    const updateWazuhNotReadyYet = jest.fn();

    await restartNodeSelected('node01', updateWazuhNotReadyYet);

    const notice = updateWazuhNotReadyYet.mock.calls[0][0];
    expect(notice).toBe('Restarting node01, please wait.');
    expect(isRestartingNotice(notice)).toBe(true);
    // Once the node is back, the notice is cleared.
    expect(updateWazuhNotReadyYet).toHaveBeenLastCalledWith('');
  });

  it('recognizes only the latest restart notice', async () => {
    mockRestart();
    mockRestart();
    const updateWazuhNotReadyYet = jest.fn();

    await restartNodeSelected('node01', updateWazuhNotReadyYet);
    await restartNodeSelected('node02', updateWazuhNotReadyYet);

    expect(isRestartingNotice('Restarting node02, please wait.')).toBe(true);
    expect(isRestartingNotice('Restarting node01, please wait.')).toBe(false);
  });

  it('does not recognize other callout states', () => {
    expect(isRestartingNotice('')).toBe(false);
    expect(isRestartingNotice(false)).toBe(false);
    expect(isRestartingNotice(undefined)).toBe(false);
    expect(isRestartingNotice('Server not ready yet.')).toBe(false);
    expect(isRestartingNotice('Server could not be recovered.')).toBe(false);
  });
});
