import {
  getSearchableSettingsData,
  clearSettingsSearchDataCache,
} from './settings-search-service';
import { getAgentReportedConfiguration } from './agent-config-service';
import { SearchableSettingField } from './searchable-settings-registry';

jest.mock('./agent-config-service', () => ({
  getAgentReportedConfiguration: jest.fn(),
}));

const getReport = getAgentReportedConfiguration as jest.Mock;

const authPortField: SearchableSettingField = {
  id: 'a.port',
  label: 'Port',
  category: 'A',
  goto: 'a',
  appliesTo: 'manager',
  managerPath: ['auth', 'port'],
};

const agentXField: SearchableSettingField = {
  id: 'x.value',
  label: 'X',
  category: 'X',
  goto: 'x',
  appliesTo: 'agent',
  agentPath: 'fim.x',
};

describe('getSearchableSettingsData', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    clearSettingsSearchDataCache();
    getReport.mockResolvedValue({ content: { fim: { x: 'value' } } });
  });

  it('rejects a missing agent id', async () => {
    await expect(
      getSearchableSettingsData(undefined as unknown as string, []),
    ).rejects.toThrow('Invalid parameters');
  });

  it('resolves the settings from the report of the agent', async () => {
    const result = await getSearchableSettingsData('001', [agentXField]);

    expect(getReport).toHaveBeenCalledWith('001');
    expect(result.values).toEqual({ 'x.value': 'value' });
  });

  it('resolves no value when the agent reported nothing', async () => {
    getReport.mockResolvedValue(null);

    const result = await getSearchableSettingsData('001', [agentXField]);

    expect(result.values).toEqual({ 'x.value': undefined });
  });

  it('skips manager-only fields entirely', async () => {
    const result = await getSearchableSettingsData('001', [
      agentXField,
      authPortField,
    ]);

    expect(result.values).toEqual({ 'x.value': 'value' });
  });

  it('caches the read for the same agent only', async () => {
    await getSearchableSettingsData('001', [agentXField]);
    await getSearchableSettingsData('001', [agentXField]);
    expect(getReport).toHaveBeenCalledTimes(1);

    await getSearchableSettingsData('002', [agentXField]);
    expect(getReport).toHaveBeenCalledTimes(2);
  });

  it('reads again once the cache is cleared', async () => {
    await getSearchableSettingsData('001', [agentXField]);
    clearSettingsSearchDataCache();
    await getSearchableSettingsData('001', [agentXField]);

    expect(getReport).toHaveBeenCalledTimes(2);
  });

  it('does not keep a failed read', async () => {
    getReport.mockRejectedValueOnce(new Error('boom'));
    await expect(
      getSearchableSettingsData('001', [agentXField]),
    ).rejects.toThrow('boom');

    const result = await getSearchableSettingsData('001', [agentXField]);
    expect(result.values).toEqual({ 'x.value': 'value' });
  });
});
