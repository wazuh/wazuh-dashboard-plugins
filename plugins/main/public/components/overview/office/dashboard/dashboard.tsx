import React from 'react';
import { FindingsCloudServicesDataSourceRepository } from '../../../common/data-source';
import { Office365DataSource } from '../../../common/data-source/pattern/events/office-365/office-365-data-source';
import {
  OFFICE_365_DASHBOARD_ID,
  WAZUH_SAMPLE_ALERTS_CATEGORY_SECURITY,
} from '../../../../../common/constants';
import { createDashboard } from '../../../common/dashboards/dashboard';
import { CLOUD_INTEGRATIONS } from '../../../common/ruleset-management/cloud-integrations';
import { IntegrationEmptyState } from '../../../common/ruleset-management/integration-empty-state';

export const DashboardOffice365 = createDashboard({
  DataSource: Office365DataSource,
  DataSourceRepositoryCreator: FindingsCloudServicesDataSourceRepository,
  getDashboardPanels: [
    {
      dashboardId: OFFICE_365_DASHBOARD_ID,
      agentDashboardId: OFFICE_365_DASHBOARD_ID,
    },
  ],
  // sampleDataWarningCategories: [WAZUH_SAMPLE_ALERTS_CATEGORY_SECURITY],
  emptyState: <IntegrationEmptyState {...CLOUD_INTEGRATIONS.office365} />,
});
