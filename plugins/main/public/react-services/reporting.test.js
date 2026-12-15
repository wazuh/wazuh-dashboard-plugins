import rison from 'rison-node';
import { ReportingService } from './reporting';
import { getPlugins, getWzCurrentAppID } from '../kibana-services';

jest.mock('../kibana-services', () => ({
  ...jest.requireActual('../kibana-services'),
  getPlugins: jest.fn(),
  getWzCurrentAppID: jest.fn(),
}));
jest.mock('./wazuh-config', () => ({ WazuhConfig: jest.fn() }));
jest.mock('./common-services', () => ({
  getErrorOrchestrator: () => ({ handleError: jest.fn() }),
}));
jest.mock('../redux/store', () => ({
  getState: () => ({
    reportingReducers: {
      dataSourceSearchContext: {
        dashboardSavedObjectId: 'dashboard-id',
        filters: [],
      },
    },
  }),
  subscribe: jest.fn(),
  dispatch: jest.fn(),
}));

describe('ReportingService.generateInContextPDFReport', () => {
  const generateInContextPDFReport = jest.fn();

  beforeEach(() => {
    generateInContextPDFReport.mockReset();
    getPlugins.mockReturnValue({
      reportsDashboards: { generateInContextPDFReport },
    });
  });

  it('titles the report with the name of the current app', async () => {
    getWzCurrentAppID.mockReturnValue('vulnerability-detection');

    await new ReportingService().generateInContextPDFReport();

    expect(generateInContextPDFReport).toHaveBeenCalledWith(
      expect.stringContaining('/app/dashboards#/view/dashboard-id'),
      { header: '# Vulnerability Detection' },
    );
  });

  it('keeps the default title outside a known app', async () => {
    getWzCurrentAppID.mockReturnValue('unknown-app');

    await new ReportingService().generateInContextPDFReport();

    expect(generateInContextPDFReport).toHaveBeenCalledWith(
      expect.any(String),
      { header: undefined },
    );
  });
});

describe('ReportingService.generateReportURL', () => {
  const filter = {
    meta: { key: 'process.name', params: { query: 'bash' }, type: 'phrase' },
  };

  const getAppState = url =>
    rison.decode(decodeURIComponent(url.match(/[?&]_a=([^&]*)/)[1]));

  it('keeps the query of the search bar', () => {
    const query = { language: 'kuery', query: 'process.name : "bash"' };

    const url = new ReportingService().generateReportURL({
      dashboardSavedObjectId: 'dashboard-id',
      filters: [filter],
      query,
    });

    expect(getAppState(url)).toEqual({ filters: [filter], query });
  });

  it('keeps a query with characters reserved in URLs', () => {
    const query = {
      language: 'lucene',
      query: 'file.path:"/etc/a&b=c#d" AND url:\'100%\'',
    };

    const url = new ReportingService().generateReportURL({
      dashboardSavedObjectId: 'dashboard-id',
      filters: [],
      query,
    });

    expect(getAppState(url).query).toEqual(query);
    // The reporting server refuses a URL with a slash after the dashboard id
    expect(url.split('#/view/')[1]).not.toContain('/');
  });

  it('puts the time range before a query with `now`', () => {
    window.history.pushState(
      {},
      '',
      '/app/it-hygiene?tab=it-hygiene&_a=(filters:!())&_g=(time:(from:now-24h,to:now))',
    );

    const url = new ReportingService().generateReportURL({
      dashboardSavedObjectId: 'dashboard-id',
      filters: [],
      query: { language: 'kuery', query: 'package.vendor : "unknown"' },
    });

    // The first `now` must be the one of the time range
    expect(url.indexOf('now')).toBe(
      url.indexOf('time:(from:now') + 'time:(from:'.length,
    );
  });
});
