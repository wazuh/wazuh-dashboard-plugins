const fs = require('fs');
const os = require('os');
const path = require('path');
const { fetchWithRetry } = require('../lib/fetch-with-retry');
const { updateManagerSchemas } = require('./update-manager-schemas');

jest.mock('../lib/fetch-with-retry', () => ({ fetchWithRetry: jest.fn() }));

const FILE_NAME = 'wazuh-manager.schema.json';

describe('updateManagerSchemas', () => {
  let destination;
  let location;

  beforeEach(() => {
    destination = fs.mkdtempSync(path.join(os.tmpdir(), 'manager-schemas-'));
    location = path.join(destination, FILE_NAME);
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    fs.rmSync(destination, { recursive: true, force: true });
    jest.restoreAllMocks();
  });

  it('writes the schema of the given reference', async () => {
    fetchWithRetry.mockResolvedValue('{"properties":{}}');

    await updateManagerSchemas('v5.1.0', destination);

    expect(fetchWithRetry).toHaveBeenCalledWith(
      `https://raw.githubusercontent.com/wazuh/wazuh/v5.1.0/src/shared_modules/manager_config/schema/${FILE_NAME}`,
    );
    expect(fs.readFileSync(location, 'utf8')).toBe('{"properties":{}}');
  });

  it.each([
    ['can’t be downloaded', () => Promise.reject(new Error('HTTP 404'))],
    ['is not valid JSON', () => Promise.resolve('<html>')],
  ])(
    'fails and keeps the current schema when the new one %s',
    async (_case, download) => {
      fs.writeFileSync(location, 'current');
      fetchWithRetry.mockImplementation(download);

      await expect(updateManagerSchemas('main', destination)).rejects.toThrow();
      expect(fs.readFileSync(location, 'utf8')).toBe('current');
    },
  );
});
