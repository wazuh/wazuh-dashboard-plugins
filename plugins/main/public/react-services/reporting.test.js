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
jest.mock(
  '../components/common/data-source/pattern/pattern-data-source-filter-manager',
  () => ({
    PatternDataSourceFilterManager: { filtersToURLFormat: () => '()' },
  }),
);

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
