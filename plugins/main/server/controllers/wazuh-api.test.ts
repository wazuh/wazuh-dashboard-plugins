import { WazuhApiCtrl } from './wazuh-api';

describe('WazuhApiCtrl.csv', () => {
  it('writes the column titles without changing the values', async () => {
    const request = jest.fn(() =>
      Promise.resolve({
        data: {
          data: {
            total_affected_items: 1,
            affected_items: [
              {
                file: '/etc/update-motd.d/00-header',
                date: '2026-12-30T10:00:00Z',
                size: 12,
              },
            ],
          },
        },
      }),
    );
    const context = {
      wazuh: {
        logger: { debug: jest.fn(), error: jest.fn() },
        api: { client: { asCurrentUser: { request } } },
      },
      wazuh_core: {
        configuration: {
          get: jest.fn(() => Promise.resolve({ 'reports.csv.maxRows': 10 })),
        },
      },
    };
    const response = {
      ok: jest.fn(options => options),
      custom: jest.fn(options => options),
    };

    await new WazuhApiCtrl().csv(
      context,
      { body: { id: 'default', path: '/syscheck/001' } },
      response,
    );

    expect(response.ok.mock.calls[0][0].body).toBe(
      'File,Date,Size\n/etc/update-motd.d/00-header,2026-12-30T10:00:00Z,12',
    );
  });
});
