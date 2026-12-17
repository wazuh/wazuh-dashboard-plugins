import React from 'react';
import { i18n } from '@osd/i18n';
import {
  WAZUH_SAMPLE_SECURITY_CONFIGURATION_ASSESSMENT,
  CONFIGURATION_ASSESSMENT_INVENTORY_ID,
  CONFIGURATION_ASSESSMENT_AGENT_INVENTORY_ID,
} from '../../../../../../common/constants';
import {
  SCAStatesDataSource,
  SCAStatesDataSourceRepository,
} from '../../../../common/data-source/pattern/sca';
import { InventoryDashboardTable } from '../../../../common/dashboards';
import { CheckDetails } from '../sca-check-details';
import { caseManagementDocumentDetailsTabs } from '../../../../common/document-details/case-management';
import { managedFilters, tableColumns } from './utils/index';
import { withSCADataSource } from '../../hocs/validate-sca-states-index-pattern';
import { withErrorBoundary } from '../../../../common/hocs';
import { compose } from 'redux';

/**
 * @fileoverview SCA Inventory component for Wazuh Dashboard
 *
 * This component displays the Security Configuration Assessment (SCA) inventory,
 * which shows the security policies and checks compliance status for Wazuh agents.
 * SCA is a module that provides continuous evaluation of security configurations
 * against established baselines, helping to identify misconfigurations and
 * compliance issues in the monitored systems.
 *
 * The inventory displays detailed information about:
 * - Policy compliance status (passed, failed, not applicable checks)
 * - Security benchmarks and standards being evaluated
 * - Configuration assessment results for each agent
 * - Detailed reports of policy checks and remediation suggestions
 *
 * This component is part of the Configuration Assessment module in Wazuh Dashboard and helps
 * security teams ensure systems are properly configured according to security
 * best practices and compliance requirements.
 */
export const SCAInventory: React.FC<{}> = compose(
  withErrorBoundary,
  withSCADataSource,
)(() => {
  return (
    <InventoryDashboardTable
      DataSource={SCAStatesDataSource}
      DataSourceRepositoryCreator={SCAStatesDataSourceRepository}
      tableDefaultColumns={tableColumns}
      managedFilters={managedFilters}
      getDashboardPanels={[
        {
          dashboardId: CONFIGURATION_ASSESSMENT_INVENTORY_ID,
          agentDashboardId: CONFIGURATION_ASSESSMENT_AGENT_INVENTORY_ID,
        },
      ]}
      tableId='sca-policies-inventory'
      categoriesSampleData={[WAZUH_SAMPLE_SECURITY_CONFIGURATION_ASSESSMENT]}
      additionalDocumentDetailsTabs={tabProps => [
        {
          id: 'sca-dashboard-tab',
          title: i18n.translate(
            'wazuh.configurationAssessment.checkDetailsTab.title',
            {
              defaultMessage: 'Configuration Assessment dashboard',
            },
          ),
          description: i18n.translate(
            'wazuh.configurationAssessment.checkDetailsTab.description',
            {
              defaultMessage: 'Dashboard of the Configuration Assessment',
            },
          ),
          name: i18n.translate(
            'wazuh.configurationAssessment.checkDetailsTab.name',
            {
              defaultMessage: 'Check Details',
            },
          ),
          content: <CheckDetails check={tabProps.document?._source?.check} />,
        },
        ...(typeof caseManagementDocumentDetailsTabs === 'function'
          ? caseManagementDocumentDetailsTabs(tabProps)
          : caseManagementDocumentDetailsTabs),
      ]}
    />
  );
});
