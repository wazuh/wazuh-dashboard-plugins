import { getDataPlugin } from '../../../../kibana-services';
import { ErrorDataSourceIndexerUnavailable } from '../../../../utils/errors';
import {
  createPatternDataSourceRepositoryUseValue,
  getIndexerAccessErrorStatus,
} from './pattern-data-source-repository-use-setting-value';

jest.mock('../../../../kibana-services', () => ({
  ...(jest.requireActual('../../../../kibana-services') as object),
  getDataPlugin: jest.fn(),
}));

const mockGet = (get: jest.Mock) =>
  (getDataPlugin as jest.Mock).mockReturnValue({ indexPatterns: { get } });

describe('getIndexerAccessErrorStatus', () => {
  it.each([
    [{ res: { status: 401 } }, undefined],
    [{ res: { status: 403 } }, undefined],
    [{ statusCode: 502 }, 502],
    [{ status: 500 }, 500],
    [{ response: { status: 503 } }, 503],
    [{ body: { statusCode: 500 } }, 500],
    [{ res: { status: 404 } }, undefined],
    [new Error('Saved object not found'), undefined],
  ])('%j -> %s', (error, expected) => {
    expect(getIndexerAccessErrorStatus(error)).toBe(expected);
  });
});

describe('PatternDataSourceRepositoryUseSettingValue.getAll', () => {
  const Repository = createPatternDataSourceRepositoryUseValue('wazuh-test*');

  it('returns an empty list when the index pattern does not exist', async () => {
    mockGet(jest.fn().mockRejectedValue({ res: { status: 404 } }));
    await expect(new Repository().getAll()).resolves.toEqual([]);
  });

  it('throws an indexer error when the indexer rejects the dashboard', async () => {
    mockGet(jest.fn().mockRejectedValue({ res: { status: 503 } }));
    await expect(new Repository().getAll()).rejects.toBeInstanceOf(
      ErrorDataSourceIndexerUnavailable,
    );
  });
});
