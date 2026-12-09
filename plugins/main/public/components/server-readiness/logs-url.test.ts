import { getServerLogsUrl } from './logs-url';

const mockGetUrlForApp = jest.fn(
  (appId: string, { path }: { path: string }) => `/app/${appId}${path}`,
);

jest.mock('../../react-services/navigation-service', () => ({
  __esModule: true,
  default: { getInstance: () => ({ getUrlForApp: mockGetUrlForApp }) },
}));

jest.mock('../../utils/applications', () => ({ logs: { id: 'logs' } }));

describe('getServerLogsUrl', () => {
  it('opens the Logs tab with the node and the search', () => {
    expect(
      getServerLogsUrl({ node: 'node01', search: 'wazuh-manager-modulesd' }),
    ).toBe(
      '/app/logs#/manager/?tab=logs&node=node01&search=wazuh-manager-modulesd',
    );
  });

  it('leaves out what it is not given', () => {
    expect(getServerLogsUrl({ node: null })).toBe(
      '/app/logs#/manager/?tab=logs',
    );
  });
});
