import React from 'react';
import { FindingsCloudServicesDataSourceRepository } from '../../../common/data-source';
import { GitHubDataSource } from '../../../common/data-source/pattern/events/github/github-data-source';
import {
  GITHUB_DASHBOARD_ID,
  GITHUB_AGENT_DASHBOARD_ID,
  WAZUH_SAMPLE_ALERTS_CATEGORY_SECURITY,
} from '../../../../../common/constants';
import { createDashboard } from '../../../common/dashboards';
import { CLOUD_INTEGRATIONS } from '../../../common/ruleset-management/cloud-integrations';
import { IntegrationEmptyState } from '../../../common/ruleset-management/integration-empty-state';

export const DashboardGitHub = createDashboard({
  DataSource: GitHubDataSource,
  DataSourceRepositoryCreator: FindingsCloudServicesDataSourceRepository,
  getDashboardPanels: [
    {
      dashboardId: GITHUB_DASHBOARD_ID,
      agentDashboardId: GITHUB_AGENT_DASHBOARD_ID,
    },
  ],
  // sampleDataWarningCategories: [WAZUH_SAMPLE_ALERTS_CATEGORY_SECURITY],
  emptyState: <IntegrationEmptyState {...CLOUD_INTEGRATIONS.github} />,
});
