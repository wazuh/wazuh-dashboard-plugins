import React from 'react';
import './styles.scss';
import {
  FindingsCloudServicesDataSourceRepository,
  AWSDataSource,
} from '../../../common/data-source';
import {
  AMAZON_WEB_SERVICES_DASHBOARD_ID,
  AMAZON_WEB_SERVICES_AGENT_DASHBOARD_ID,
  WAZUH_SAMPLE_ALERTS_CATEGORY_SECURITY,
} from '../../../../../common/constants';
import { createDashboard } from '../../../common/dashboards';
import { CLOUD_INTEGRATIONS } from '../../../common/ruleset-management/cloud-integrations';
import { IntegrationEmptyState } from '../../../common/ruleset-management/integration-empty-state';

export const DashboardAWS = createDashboard({
  DataSource: AWSDataSource,
  DataSourceRepositoryCreator: FindingsCloudServicesDataSourceRepository,
  getDashboardPanels: [
    {
      dashboardId: AMAZON_WEB_SERVICES_DASHBOARD_ID,
      agentDashboardId: AMAZON_WEB_SERVICES_AGENT_DASHBOARD_ID,
    },
  ],
  sampleDataWarningCategories: [WAZUH_SAMPLE_ALERTS_CATEGORY_SECURITY],
  emptyState: (
    <IntegrationEmptyState {...CLOUD_INTEGRATIONS['amazon-web-services']} />
  ),
});
