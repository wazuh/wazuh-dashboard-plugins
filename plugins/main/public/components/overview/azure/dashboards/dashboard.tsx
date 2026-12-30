import React from 'react';
import {
  FindingsCloudServicesDataSourceRepository,
  AzureDataSource,
} from '../../../common/data-source';

import {
  AZURE_DASHBOARD_ID,
  AZURE_AGENT_DASHBOARD_ID,
  WAZUH_SAMPLE_ALERTS_CATEGORY_SECURITY,
} from '../../../../../common/constants';
import { createDashboard } from '../../../common/dashboards';
import { CLOUD_INTEGRATIONS } from '../../../common/ruleset-management/cloud-integrations';
import { IntegrationEmptyState } from '../../../common/ruleset-management/integration-empty-state';

export const DashboardAzure = createDashboard({
  DataSource: AzureDataSource,
  DataSourceRepositoryCreator: FindingsCloudServicesDataSourceRepository,
  getDashboardPanels: [
    {
      dashboardId: AZURE_DASHBOARD_ID,
      agentDashboardId: AZURE_AGENT_DASHBOARD_ID,
      className: 'wz-dashboard-hide-tables-pagination-export-csv-controls',
    },
  ],
  sampleDataWarningCategories: [WAZUH_SAMPLE_ALERTS_CATEGORY_SECURITY],
  emptyState: (
    <IntegrationEmptyState {...CLOUD_INTEGRATIONS['microsoft-graph-api']} />
  ),
});
