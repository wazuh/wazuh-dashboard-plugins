import React from 'react';
import { FindingsCloudServicesDataSourceRepository } from '../../../common/data-source';
import { GoogleCloudDataSource } from '../../../common/data-source/pattern/events/google-cloud/google-cloud-data-source';
import {
  GOOGLE_CLOUD_DASHBOARD_ID,
  GOOGLE_CLOUD_AGENT_DASHBOARD_ID,
  WAZUH_SAMPLE_ALERTS_CATEGORY_SECURITY,
} from '../../../../../common/constants';
import { createDashboard } from '../../../common/dashboards';
import { CLOUD_INTEGRATIONS } from '../../../common/ruleset-management/cloud-integrations';
import { IntegrationEmptyState } from '../../../common/ruleset-management/integration-empty-state';

export const DashboardGoogleCloud = createDashboard({
  DataSource: GoogleCloudDataSource,
  DataSourceRepositoryCreator: FindingsCloudServicesDataSourceRepository,
  getDashboardPanels: [
    {
      dashboardId: GOOGLE_CLOUD_DASHBOARD_ID,
      agentDashboardId: GOOGLE_CLOUD_AGENT_DASHBOARD_ID,
    },
  ],
  sampleDataWarningCategories: [WAZUH_SAMPLE_ALERTS_CATEGORY_SECURITY],
  emptyState: <IntegrationEmptyState {...CLOUD_INTEGRATIONS['google-cloud']} />,
});
