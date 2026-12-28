/*
 * Wazuh app - Simple description for each App tabs
 * Copyright (C) 2015-2022 Wazuh, Inc.
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * Find more information about this on the LICENSE file.
 */
import React from 'react';
import { i18n } from '@osd/i18n';
import { MainMitre } from './main-mitre';
import { ModuleMitreAttackIntelligence } from '../../overview/mitre/intelligence';
import { ComplianceTable } from '../../overview/compliance-table';
import {
  ButtonInventoryDownloadCsv as ButtonInventoryDownloadCsvComponent,
  ButtonModuleGenerateReport as ButtonModuleGenerateReportComponent,
} from '../modules/buttons';
import { OfficePanel } from '../../overview/office/panel';
import { GitHubPanel } from '../../overview/github/panel';
import {
  WazuhDiscover,
  WazuhDiscoverProps,
} from '../wazuh-discover/wz-discover';
import { caseManagementDocumentDetailsTabs as findingsDocumentDetailsTabs } from '../document-details/case-management';
import { threatHuntingColumns } from '../../overview/threat-hunting/events/threat-hunting-columns';
import { vulnerabilitiesColumns } from '../../overview/vulnerabilities/events/vulnerabilities-columns';
import { dockerColumns } from '../../overview/docker/events/docker-columns';
import { googleCloudColumns } from '../../overview/google-cloud/events/google-cloud-columns';
import { amazonWebServicesColumns } from '../../overview/amazon-web-services/events/amazon-web-services-columns';
import { office365Columns } from '../../overview/office/events/office-365-columns';
import { fileIntegrityMonitoringColumns } from '../../overview/fim/events/file-integrity-monitoring-columns';
import { configurationAssessmentColumns } from '../../overview/sca/events/configuration-assessment-columns';
import { createRegulatoryComplianceColumns } from '../../overview/regulatory-compliance/shared/create-regulatory-compliance-columns';
import { githubColumns } from '../../overview/github/events/github-columns';
import { mitreAttackColumns } from '../../overview/mitre/events/mitre-attack-columns';
import { malwareDetectionColumns } from '../../overview/malware-detection/events/malware-detection-columns';
import { activeResponsesColumns } from '../../overview/active-responses/events/active-responses-columns';
import { ActiveResponseFlyoutBody } from '../../overview/active-responses/events/active-response-flyout-body';
import { azureColumns } from '../../overview/azure/events/azure-columns';
import { itHygieneFindingsColumns } from '../../overview/it-hygiene/events/it-hygiene-findings-columns';
import {
  TAB_VIEW_ID_DASHBOARD,
  TAB_VIEW_ID_EVENTS,
  TAB_VIEW_ID_RESPONSES,
  TAB_NAMES,
  TAB_VIEW_NAME_DASHBOARD,
  TAB_VIEW_NAME_EVENTS,
  TAB_VIEW_NAME_RESPONSES,
  WAZUH_MODULES_ID,
  WAZUH_SAMPLE_ACTIVE_RESPONSES,
  WAZUH_SAMPLE_ALERTS_CATEGORY_AUDITING_POLICY_MONITORING,
  WAZUH_SAMPLE_ALERTS_CATEGORY_SECURITY,
  WAZUH_SAMPLE_ALERTS_CATEGORY_THREAT_DETECTION,
  WAZUH_VULNERABILITIES_PATTERN,
  WAZUH_ACTIVE_RESPONSES_PATTERN,
} from '../../../../common/constants';
import {
  DashboardGitHub,
  DashboardGDPR,
  DashboardPCIDSS,
  DashboardDocker,
  DashboardMalwareDetection,
  DashboardFIM,
  DashboardNIST80053,
  DashboardHIPAA,
  DashboardTSC,
  DashboardMITRE,
  DashboardAWS,
  DashboardOffice365,
  DashboardThreatHunting,
  DashboardGoogleCloud,
  DashboardVuls,
  InventoryVuls,
  DashboardAzure,
  DashboardActiveResponses,
  CaseManagementCases,
  DashboardCaseManagement,
} from '../../overview';
import {
  DockerDataSource,
  AlertsVulnerabilitiesDataSource,
  AWSDataSource,
  FIMFindingsDataSource,
  ITHygieneFindingsDataSource,
  GitHubDataSource,
  MalwareDetectionDataSource,
  TSCDataSource,
  GoogleCloudDataSource,
  NIST80053DataSource,
  MitreAttackDataSource,
  GDPRDataSource,
  ConfigurationAssessmentDataSource,
  HIPAADataSource,
  PCIDSSDataSource,
  Office365DataSource,
  ThreatHuntingDataSource,
  AzureDataSource,
  ActiveResponsesDataSource,
  ActiveResponsesDataSourceRepository,
} from '../data-source';
import { ButtonExploreAgent } from '../../wz-agent-selector/button-explore-agent';
import {
  DashboardITHygiene,
  ITHygieneNetworksInventory,
  ITHygienePackagesInventory,
  ITHygieneProcessesInventory,
  ITHygieneSystemInventory,
  ITHygieneUsersInventory,
  ITHygieneServicesInventory,
} from '../../overview/it-hygiene';
import {
  RegulatoryComplianceCMMC,
  RegulatoryComplianceFedRAMP,
  RegulatoryComplianceGDPR,
  RegulatoryComplianceHIPAA,
  RegulatoryComplianceISO27001,
  RegulatoryComplianceNIS2,
  RegulatoryComplianceNIST800171,
  RegulatoryComplianceNIST80053,
  RegulatoryCompliancePCIDSS,
  RegulatoryComplianceTSC,
} from '../../overview/regulatory-compliance';
import { InventoryFIM } from '../../overview/fim';
import { ButtonAboutFileIntegrityMonitoring } from '../../overview/fim/components/about/button-about-file-integrity-monitoring';
import { FimEmptyState } from '../../overview/fim/components/empty-state/fim-empty-state';
import { CLOUD_INTEGRATIONS } from '../ruleset-management/cloud-integrations';
import { IntegrationEmptyState } from '../ruleset-management/integration-empty-state';
import { DockerEmptyState } from '../../overview/docker/components/empty-state';
import { SCAInventory, SCADashboard } from '../../overview/sca';
import { ButtonAboutConfigurationAssessment } from '../../overview/sca/components/about/button-about-configuration-assessment';
import { ButtonAboutIncidentResponse } from '../../overview/active-responses/about/button-about-incident-response';
import { IncidentResponseEmptyState } from '../../overview/active-responses/components/incident-response-empty-state';
import { ButtonAboutITHygiene } from '../../overview/it-hygiene/components/about/button-about-it-hygiene';
import { ButtonAboutThreatHunting } from '../../overview/threat-hunting/components/about/button-about-threat-hunting';
import { ButtonAboutVulnerabilityDetection } from '../../overview/vulnerabilities/components/about/button-about-vulnerability-detection';
import { ButtonAboutMitreAttack } from '../../overview/mitre/components/about/button-about-mitre-attack';
import { ButtonAboutCaseManagement } from '../../overview/case-management/components/about/button-about-case-management';
import { ButtonAboutRegulatoryCompliance } from '../../overview/regulatory-compliance/components/about/button-about-regulatory-compliance';
import { ButtonComplianceGenerateReport as ButtonComplianceGenerateReportComponent } from '../../overview/regulatory-compliance/components/generate-report/button-compliance-generate-report';
import { ButtonAboutDocker } from '../../overview/docker/components/about/button-about-docker';
import { ButtonAboutAmazonWebServices } from '../../overview/amazon-web-services/components/about/button-about-amazon-web-services';
import { ButtonAboutGoogleCloud } from '../../overview/google-cloud/components/about/button-about-google-cloud';
import { ButtonAboutGitHub } from '../../overview/github/components/about/button-about-github';
import { ButtonAboutOffice365 } from '../../overview/office/components/about/button-about-office-365';
import { ButtonAboutMicrosoftGraphApi } from '../../overview/azure/components/about/button-about-microsoft-graph-api';
import { ButtonAboutMalwareDetection } from '../../overview/malware-detection/components/about/button-about-malware-detection';
import { MalwareDetectionEmptyState } from '../../overview/malware-detection/components/empty-state/malware-detection-empty-state';
import { ThreatHuntingEmptyState } from '../../overview/threat-hunting/components/empty-state/threat-hunting-empty-state';
import { ReportingService } from '../../../react-services';
import { WAZUH_MODULES } from '../../../../common/wazuh-modules';

const ButtonModuleGenerateReport = {
  condition: () => new ReportingService().reportDashboardPluginExist(),
  component: ButtonModuleGenerateReportComponent,
};

const ButtonComplianceGenerateReport = {
  condition: () => new ReportingService().reportDashboardPluginExist(),
  component: ButtonComplianceGenerateReportComponent,
};

// Buttons of each framework tab of Regulatory Compliance
const regulatoryComplianceButtons = [
  ButtonExploreAgent,
  ButtonComplianceGenerateReport,
];

const ButtonInventoryDownloadCsv = {
  component: ButtonInventoryDownloadCsvComponent,
};

const renderDiscoverTab = (props: WazuhDiscoverProps) => {
  return {
    id: TAB_VIEW_ID_EVENTS,
    name: TAB_VIEW_NAME_EVENTS,
    buttons: [ButtonExploreAgent],
    component: () => <WazuhDiscover {...props} />,
  };
};

/**
 * Renders a findings discover tab with the shared Case management tab in its
 * Document details flyout, available for all modules backed by wazuh-findings-v5*
 * indices (see wazuh-indexer-plugins#1220). The case tab lets analysts triage and
 * annotate individual findings directly from the flyout without leaving the dashboard.
 */
const renderFindingsDiscoverTab = (
  props: WazuhDiscoverProps,
): ReturnType<typeof renderDiscoverTab> =>
  renderDiscoverTab({
    ...props,
    additionalDocumentDetailsTabs: findingsDocumentDetailsTabs,
  });

/**
 * Adds an About button at the start of the buttons of every tab of a module, so the About flyout
 * is available in all its views.
 */
const withAboutButton = <
  T extends { tabs: Array<{ buttons?: unknown[]; [key: string]: unknown }> },
>(
  module: T,
  AboutButton: React.ComponentType,
): T =>
  ({
    ...module,
    tabs: module.tabs.map(tab => ({
      ...tab,
      buttons: [AboutButton, ...(tab.buttons ?? [])],
    })),
  } as T);

export const ModulesDefaults = {
  general: withAboutButton(
    {
      init: TAB_VIEW_ID_DASHBOARD, // The apps define a redirection URL when accessing so this value could be ignored. There is a recovery mechanism to select an available tab if the tabView URL query parameter has a value that is not one of the availabels in the tabs IDs
      tabs: [
        {
          id: TAB_VIEW_ID_DASHBOARD,
          name: TAB_VIEW_NAME_DASHBOARD,
          buttons: [ButtonExploreAgent, ButtonModuleGenerateReport],
          component: DashboardThreatHunting,
        },
        renderFindingsDiscoverTab({
          moduleId: 'threat-hunting',
          tableColumns: threatHuntingColumns,
          DataSource: ThreatHuntingDataSource,
          categoriesSampleData: [
            WAZUH_SAMPLE_ALERTS_CATEGORY_SECURITY,
            WAZUH_SAMPLE_ALERTS_CATEGORY_AUDITING_POLICY_MONITORING,
            WAZUH_SAMPLE_ALERTS_CATEGORY_THREAT_DETECTION,
          ],
          emptyState: <ThreatHuntingEmptyState />,
        }),
      ],
      availableFor: ['manager', 'agent'],
    },
    ButtonAboutThreatHunting,
  ),
  caseManagement: withAboutButton(
    {
      init: TAB_VIEW_ID_DASHBOARD,
      tabs: [
        {
          id: TAB_VIEW_ID_DASHBOARD,
          name: TAB_VIEW_NAME_DASHBOARD,
          buttons: [ButtonExploreAgent, ButtonModuleGenerateReport],
          component: DashboardCaseManagement,
        },
        {
          id: 'cases',
          name: TAB_NAMES.cases,
          buttons: [ButtonExploreAgent],
          component: CaseManagementCases,
        },
      ],
      availableFor: ['manager', 'agent'],
    },
    ButtonAboutCaseManagement,
  ),
  fim: {
    init: TAB_VIEW_ID_DASHBOARD,
    tabs: [
      {
        id: TAB_VIEW_ID_DASHBOARD,
        name: TAB_VIEW_NAME_DASHBOARD,
        buttons: [
          ButtonAboutFileIntegrityMonitoring,
          ButtonExploreAgent,
          ButtonModuleGenerateReport,
        ],
        component: DashboardFIM,
      },
      {
        id: 'inventory',
        name: TAB_NAMES.inventory,
        buttons: [ButtonAboutFileIntegrityMonitoring, ButtonExploreAgent],
        component: InventoryFIM,
      },
      {
        ...renderFindingsDiscoverTab({
          moduleId: 'fim',
          tableColumns: fileIntegrityMonitoringColumns,
          DataSource: FIMFindingsDataSource,
          categoriesSampleData: [WAZUH_SAMPLE_ALERTS_CATEGORY_SECURITY],
          emptyState: <FimEmptyState kind='findings' />,
        }),
        buttons: [ButtonAboutFileIntegrityMonitoring, ButtonExploreAgent],
      },
    ],
    availableFor: ['manager', 'agent'],
  },
  microsoftGraphAPI: withAboutButton(
    {
      init: TAB_VIEW_ID_DASHBOARD,
      tabs: [
        {
          id: TAB_VIEW_ID_DASHBOARD,
          name: TAB_VIEW_NAME_DASHBOARD,
          buttons: [ButtonExploreAgent, ButtonModuleGenerateReport],
          component: DashboardAzure,
        },
        renderFindingsDiscoverTab({
          moduleId: 'microsoftGraphAPI',
          tableColumns: azureColumns,
          DataSource: AzureDataSource,
          categoriesSampleData: [WAZUH_SAMPLE_ALERTS_CATEGORY_SECURITY],
          emptyState: (
            <IntegrationEmptyState
              {...CLOUD_INTEGRATIONS['microsoft-graph-api']}
            />
          ),
        }),
      ],
      availableFor: ['manager', 'agent'],
    },
    ButtonAboutMicrosoftGraphApi,
  ),
  aws: withAboutButton(
    {
      init: TAB_VIEW_ID_DASHBOARD,
      tabs: [
        {
          id: TAB_VIEW_ID_DASHBOARD,
          name: TAB_VIEW_NAME_DASHBOARD,
          buttons: [ButtonExploreAgent, ButtonModuleGenerateReport],
          component: DashboardAWS,
        },
        renderFindingsDiscoverTab({
          moduleId: 'aws',
          tableColumns: amazonWebServicesColumns,
          DataSource: AWSDataSource,
          categoriesSampleData: [WAZUH_SAMPLE_ALERTS_CATEGORY_SECURITY],
          emptyState: (
            <IntegrationEmptyState
              {...CLOUD_INTEGRATIONS['amazon-web-services']}
            />
          ),
        }),
      ],
      availableFor: ['manager', 'agent'],
    },
    ButtonAboutAmazonWebServices,
  ),
  gcp: withAboutButton(
    {
      init: TAB_VIEW_ID_DASHBOARD,
      tabs: [
        {
          id: TAB_VIEW_ID_DASHBOARD,
          name: TAB_VIEW_NAME_DASHBOARD,
          component: DashboardGoogleCloud,
          buttons: [ButtonExploreAgent, ButtonModuleGenerateReport],
        },
        renderFindingsDiscoverTab({
          moduleId: 'gcp',
          tableColumns: googleCloudColumns,
          DataSource: GoogleCloudDataSource,
          categoriesSampleData: [WAZUH_SAMPLE_ALERTS_CATEGORY_SECURITY],
          emptyState: (
            <IntegrationEmptyState {...CLOUD_INTEGRATIONS['google-cloud']} />
          ),
        }),
      ],
      availableFor: ['manager', 'agent'],
    },
    ButtonAboutGoogleCloud,
  ),
  // This module is Malware Detection. Ref: https://github.com/wazuh/wazuh-dashboard-plugins/issues/5893
  pm: {
    init: TAB_VIEW_ID_DASHBOARD,
    tabs: [
      {
        id: TAB_VIEW_ID_DASHBOARD,
        name: TAB_VIEW_NAME_DASHBOARD,
        buttons: [
          ButtonAboutMalwareDetection,
          ButtonExploreAgent,
          ButtonModuleGenerateReport,
        ],
        component: DashboardMalwareDetection,
      },
      {
        ...renderFindingsDiscoverTab({
          moduleId: 'pm',
          tableColumns: malwareDetectionColumns,
          DataSource: MalwareDetectionDataSource,
          categoriesSampleData: [
            WAZUH_SAMPLE_ALERTS_CATEGORY_AUDITING_POLICY_MONITORING,
          ],
          emptyState: <MalwareDetectionEmptyState />,
        }),
        buttons: [ButtonAboutMalwareDetection, ButtonExploreAgent],
      },
    ],
    availableFor: ['manager', 'agent'],
  },
  sca: {
    init: TAB_VIEW_ID_DASHBOARD,
    tabs: [
      {
        id: TAB_VIEW_ID_DASHBOARD,
        name: TAB_VIEW_NAME_DASHBOARD,
        buttons: [ButtonAboutConfigurationAssessment, ButtonExploreAgent],
        component: SCADashboard,
      },
      {
        id: 'inventory',
        name: TAB_NAMES.inventory,
        buttons: [ButtonAboutConfigurationAssessment, ButtonExploreAgent],
        component: SCAInventory,
      },
      {
        ...renderFindingsDiscoverTab({
          moduleId: 'sca',
          tableColumns: configurationAssessmentColumns,
          DataSource: ConfigurationAssessmentDataSource,
          categoriesSampleData: [],
        }),
        buttons: [ButtonAboutConfigurationAssessment, ButtonExploreAgent],
      },
    ],
    buttons: ['settings'],
    availableFor: ['manager', 'agent'],
  },
  office: withAboutButton(
    {
      init: TAB_VIEW_ID_DASHBOARD,
      tabs: [
        {
          id: TAB_VIEW_ID_DASHBOARD,
          name: TAB_VIEW_NAME_DASHBOARD,
          component: DashboardOffice365,
          buttons: [ButtonExploreAgent, ButtonModuleGenerateReport],
        },
        {
          id: 'inventory',
          name: TAB_NAMES.panel,
          buttons: [ButtonExploreAgent],
          component: OfficePanel,
        },
        renderFindingsDiscoverTab({
          moduleId: 'office',
          tableColumns: office365Columns,
          DataSource: Office365DataSource,
          categoriesSampleData: [WAZUH_SAMPLE_ALERTS_CATEGORY_SECURITY],
          emptyState: (
            <IntegrationEmptyState {...CLOUD_INTEGRATIONS.office365} />
          ),
        }),
      ],
      availableFor: ['manager', 'agent'],
    },
    ButtonAboutOffice365,
  ),
  github: withAboutButton(
    {
      init: TAB_VIEW_ID_DASHBOARD,
      tabs: [
        {
          id: TAB_VIEW_ID_DASHBOARD,
          name: TAB_VIEW_NAME_DASHBOARD,
          buttons: [ButtonExploreAgent, ButtonModuleGenerateReport],
          component: DashboardGitHub,
        },
        {
          id: 'inventory',
          name: TAB_NAMES.panel,
          buttons: [ButtonExploreAgent],
          component: GitHubPanel,
        },
        renderFindingsDiscoverTab({
          moduleId: 'github',
          tableColumns: githubColumns,
          DataSource: GitHubDataSource,
          categoriesSampleData: [WAZUH_SAMPLE_ALERTS_CATEGORY_SECURITY],
          emptyState: <IntegrationEmptyState {...CLOUD_INTEGRATIONS.github} />,
        }),
      ],
      availableFor: ['manager', 'agent'],
    },
    ButtonAboutGitHub,
  ),
  vuls: withAboutButton(
    {
      init: TAB_VIEW_ID_DASHBOARD,
      tabs: [
        {
          id: TAB_VIEW_ID_DASHBOARD,
          name: TAB_VIEW_NAME_DASHBOARD,
          component: DashboardVuls,
          /* For ButtonExploreAgent to insert correctly according to the module's index pattern, the moduleIndexPatternTitle parameter is added. By default it applies the index pattern wazuh-events-v5* */
          buttons: [
            ({ ...props }) => (
              <ButtonExploreAgent
                {...props}
                moduleIndexPatternTitle={WAZUH_VULNERABILITIES_PATTERN}
              />
            ),
            ButtonModuleGenerateReport,
          ],
        },
        {
          id: 'inventory',
          name: TAB_NAMES.inventory,
          component: InventoryVuls,
          /* For ButtonExploreAgent to insert correctly according to the module's index pattern, the moduleIndexPatternTitle parameter is added. By default it applies the index pattern wazuh-events-v5* */
          buttons: [
            ({ ...props }) => (
              <ButtonExploreAgent
                {...props}
                moduleIndexPatternTitle={WAZUH_VULNERABILITIES_PATTERN}
              />
            ),
          ],
        },
        renderDiscoverTab({
          moduleId: 'vuls',
          tableColumns: vulnerabilitiesColumns,
          DataSource: AlertsVulnerabilitiesDataSource,
          categoriesSampleData: [WAZUH_SAMPLE_ALERTS_CATEGORY_THREAT_DETECTION],
        }),
      ],
      buttons: ['settings'],
      availableFor: ['manager', 'agent'],
    },
    ButtonAboutVulnerabilityDetection,
  ),
  mitre: withAboutButton(
    {
      init: TAB_VIEW_ID_DASHBOARD,
      tabs: [
        {
          id: TAB_VIEW_ID_DASHBOARD,
          name: TAB_VIEW_NAME_DASHBOARD,
          buttons: [ButtonExploreAgent, ButtonModuleGenerateReport],
          component: DashboardMITRE,
        },
        {
          id: 'intelligence',
          name: TAB_NAMES.intelligence,
          component: ModuleMitreAttackIntelligence,
        },
        {
          id: 'inventory',
          name: TAB_NAMES.framework,
          buttons: [ButtonExploreAgent],
          component: MainMitre,
        },
        renderFindingsDiscoverTab({
          moduleId: 'mitre',
          DataSource: MitreAttackDataSource,
          tableColumns: mitreAttackColumns,
          categoriesSampleData: [
            WAZUH_SAMPLE_ALERTS_CATEGORY_THREAT_DETECTION,
            WAZUH_SAMPLE_ALERTS_CATEGORY_SECURITY,
          ],
        }),
      ],
      availableFor: ['manager', 'agent'],
    },
    ButtonAboutMitreAttack,
  ),
  docker: withAboutButton(
    {
      init: TAB_VIEW_ID_DASHBOARD,
      tabs: [
        {
          id: TAB_VIEW_ID_DASHBOARD,
          name: TAB_VIEW_NAME_DASHBOARD,
          buttons: [ButtonExploreAgent, ButtonModuleGenerateReport],
          component: DashboardDocker,
        },
        renderFindingsDiscoverTab({
          moduleId: 'docker',
          tableColumns: dockerColumns,
          DataSource: DockerDataSource,
          categoriesSampleData: [WAZUH_SAMPLE_ALERTS_CATEGORY_THREAT_DETECTION],
          emptyState: <DockerEmptyState />,
        }),
      ],
      availableFor: ['manager', 'agent'],
    },
    ButtonAboutDocker,
  ),
  pci: {
    init: TAB_VIEW_ID_DASHBOARD,
    tabs: [
      {
        id: TAB_VIEW_ID_DASHBOARD,
        name: TAB_VIEW_NAME_DASHBOARD,
        buttons: [ButtonExploreAgent, ButtonModuleGenerateReport],
        component: DashboardPCIDSS,
      },
      {
        id: 'inventory',
        name: TAB_NAMES.controls,
        buttons: [ButtonExploreAgent],
        component: (props: any) => (
          <ComplianceTable {...props} DataSource={PCIDSSDataSource} />
        ),
      },
      renderFindingsDiscoverTab({
        moduleId: 'pci',
        tableColumns: createRegulatoryComplianceColumns(
          'wazuh.rule.compliance.pci_dss',
          300,
        ),
        DataSource: PCIDSSDataSource,
        categoriesSampleData: [WAZUH_SAMPLE_ALERTS_CATEGORY_SECURITY],
      }),
    ],
    availableFor: ['manager', 'agent'],
  },
  hipaa: {
    init: TAB_VIEW_ID_DASHBOARD,
    tabs: [
      {
        id: TAB_VIEW_ID_DASHBOARD,
        name: TAB_VIEW_NAME_DASHBOARD,
        buttons: [ButtonExploreAgent, ButtonModuleGenerateReport],
        component: DashboardHIPAA,
      },
      {
        id: 'inventory',
        name: TAB_NAMES.controls,
        buttons: [ButtonExploreAgent],
        component: (props: any) => (
          <ComplianceTable {...props} DataSource={HIPAADataSource} />
        ),
      },
      renderFindingsDiscoverTab({
        moduleId: 'hipaa',
        tableColumns: createRegulatoryComplianceColumns(
          'wazuh.rule.compliance.hipaa',
        ),
        DataSource: HIPAADataSource,
        categoriesSampleData: [WAZUH_SAMPLE_ALERTS_CATEGORY_SECURITY],
      }),
    ],
    availableFor: ['manager', 'agent'],
  },
  nist: {
    init: TAB_VIEW_ID_DASHBOARD,
    tabs: [
      {
        id: TAB_VIEW_ID_DASHBOARD,
        name: TAB_VIEW_NAME_DASHBOARD,
        buttons: [ButtonExploreAgent, ButtonModuleGenerateReport],
        component: DashboardNIST80053,
      },
      {
        id: 'inventory',
        name: TAB_NAMES.controls,
        buttons: [ButtonExploreAgent],
        component: (props: any) => (
          <ComplianceTable {...props} DataSource={NIST80053DataSource} />
        ),
      },
      renderFindingsDiscoverTab({
        moduleId: 'nist',
        tableColumns: createRegulatoryComplianceColumns(
          'wazuh.rule.compliance.nist_800_53',
          300,
        ),
        DataSource: NIST80053DataSource,
        categoriesSampleData: [WAZUH_SAMPLE_ALERTS_CATEGORY_SECURITY],
      }),
    ],
    availableFor: ['manager', 'agent'],
  },
  gdpr: {
    init: TAB_VIEW_ID_DASHBOARD,
    tabs: [
      {
        id: TAB_VIEW_ID_DASHBOARD,
        name: TAB_VIEW_NAME_DASHBOARD,
        buttons: [ButtonExploreAgent, ButtonModuleGenerateReport],
        component: DashboardGDPR,
      },
      {
        id: 'inventory',
        name: TAB_NAMES.controls,
        buttons: [ButtonExploreAgent],
        component: (props: any) => (
          <ComplianceTable {...props} DataSource={GDPRDataSource} />
        ),
      },
      renderFindingsDiscoverTab({
        moduleId: 'gdpr',
        tableColumns: createRegulatoryComplianceColumns(
          'wazuh.rule.compliance.gdpr',
        ),
        DataSource: GDPRDataSource,
        categoriesSampleData: [WAZUH_SAMPLE_ALERTS_CATEGORY_SECURITY],
      }),
    ],
    availableFor: ['manager', 'agent'],
  },
  tsc: {
    init: TAB_VIEW_ID_DASHBOARD,
    tabs: [
      {
        id: TAB_VIEW_ID_DASHBOARD,
        name: TAB_VIEW_NAME_DASHBOARD,
        buttons: [ButtonExploreAgent, ButtonModuleGenerateReport],
        component: DashboardTSC,
      },
      {
        id: 'inventory',
        name: TAB_NAMES.controls,
        buttons: [ButtonExploreAgent],
        component: (props: any) => (
          <ComplianceTable {...props} DataSource={TSCDataSource} />
        ),
      },
      renderFindingsDiscoverTab({
        moduleId: 'tsc',
        tableColumns: createRegulatoryComplianceColumns(
          'wazuh.rule.compliance.tsc',
        ),
        DataSource: TSCDataSource,
        categoriesSampleData: [WAZUH_SAMPLE_ALERTS_CATEGORY_SECURITY],
      }),
    ],
    availableFor: ['manager', 'agent'],
  },

  'it-hygiene': {
    init: TAB_VIEW_ID_DASHBOARD,
    tabs: [
      {
        id: TAB_VIEW_ID_DASHBOARD,
        name: TAB_VIEW_NAME_DASHBOARD,
        buttons: [
          ButtonAboutITHygiene,
          ButtonExploreAgent,
          ButtonModuleGenerateReport,
        ],
        component: DashboardITHygiene,
      },
      {
        id: 'system',
        name: TAB_NAMES.system,
        buttons: [
          ButtonAboutITHygiene,
          ButtonExploreAgent,
          ButtonInventoryDownloadCsv,
        ],
        component: ITHygieneSystemInventory,
      },
      {
        id: 'software',
        name: TAB_NAMES.software,
        buttons: [
          ButtonAboutITHygiene,
          ButtonExploreAgent,
          ButtonInventoryDownloadCsv,
        ],
        component: ITHygienePackagesInventory,
      },
      {
        id: 'processes',
        name: TAB_NAMES.processes,
        buttons: [
          ButtonAboutITHygiene,
          ButtonExploreAgent,
          ButtonInventoryDownloadCsv,
        ],
        component: ITHygieneProcessesInventory,
      },
      {
        id: 'network',
        name: TAB_NAMES.network,
        buttons: [
          ButtonAboutITHygiene,
          ButtonExploreAgent,
          ButtonInventoryDownloadCsv,
        ],
        component: ITHygieneNetworksInventory,
      },
      {
        id: 'users',
        name: TAB_NAMES.identity,
        buttons: [
          ButtonAboutITHygiene,
          ButtonExploreAgent,
          ButtonInventoryDownloadCsv,
        ],
        component: ITHygieneUsersInventory,
      },
      {
        id: 'services',
        name: TAB_NAMES.services,
        buttons: [
          ButtonAboutITHygiene,
          ButtonExploreAgent,
          ButtonInventoryDownloadCsv,
        ],
        component: ITHygieneServicesInventory,
      },
      {
        ...renderFindingsDiscoverTab({
          moduleId: 'it-hygiene',
          tableColumns: itHygieneFindingsColumns,
          DataSource: ITHygieneFindingsDataSource,
          categoriesSampleData: [WAZUH_SAMPLE_ALERTS_CATEGORY_SECURITY],
        }),
        buttons: [ButtonAboutITHygiene, ButtonExploreAgent],
      },
    ],
    availableFor: ['manager', 'agent'],
  },
  'incident-response-dashboard': {
    init: TAB_VIEW_ID_DASHBOARD,
    tabs: [
      {
        id: TAB_VIEW_ID_DASHBOARD,
        name: TAB_VIEW_NAME_DASHBOARD,
        buttons: [
          ButtonAboutIncidentResponse,
          ({ ...props }) => (
            <ButtonExploreAgent
              {...props}
              moduleIndexPatternTitle={WAZUH_ACTIVE_RESPONSES_PATTERN}
            />
          ),
          ButtonModuleGenerateReport,
        ],
        component: DashboardActiveResponses,
      },
      {
        id: TAB_VIEW_ID_RESPONSES,
        name: TAB_VIEW_NAME_RESPONSES,
        buttons: [
          ButtonAboutIncidentResponse,
          ({ ...props }) => (
            <ButtonExploreAgent
              {...props}
              moduleIndexPatternTitle={WAZUH_ACTIVE_RESPONSES_PATTERN}
            />
          ),
        ],
        component: () => (
          <WazuhDiscover
            moduleId='active-response-dashboard-responses'
            tableColumns={activeResponsesColumns}
            DataSource={ActiveResponsesDataSource}
            DataSourceRepository={ActiveResponsesDataSourceRepository}
            categoriesSampleData={[WAZUH_SAMPLE_ACTIVE_RESPONSES]}
            emptyState={<IncidentResponseEmptyState />}
            flyoutTitle={i18n.translate(
              'wazuh.common.moduleTabs.activeResponses.flyoutTitle',
              { defaultMessage: 'Active response details' },
            )}
            additionalDocumentDetailsTabs={({ document }) => [
              {
                id: 'source-finding',
                name: i18n.translate(
                  'wazuh.common.moduleTabs.activeResponses.sourceFindingTab',
                  { defaultMessage: 'Source finding' },
                ),
                content: <ActiveResponseFlyoutBody hit={document} />,
              },
            ]}
          />
        ),
      },
    ],
    availableFor: ['manager', 'agent'],
  },
  'regulatory-compliance': withAboutButton(
    {
      init: 'pci-dss',
      tabs: [
        {
          id: WAZUH_MODULES_ID.PCI_DSS,
          name: WAZUH_MODULES[WAZUH_MODULES_ID.PCI_DSS].title,
          buttons: regulatoryComplianceButtons,
          component: RegulatoryCompliancePCIDSS,
        },
        {
          id: WAZUH_MODULES_ID.CMMC,
          name: WAZUH_MODULES[WAZUH_MODULES_ID.CMMC].title,
          buttons: regulatoryComplianceButtons,
          component: RegulatoryComplianceCMMC,
        },
        {
          id: WAZUH_MODULES_ID.FEDRAMP,
          name: WAZUH_MODULES[WAZUH_MODULES_ID.FEDRAMP].title,
          buttons: regulatoryComplianceButtons,
          component: RegulatoryComplianceFedRAMP,
        },
        {
          id: WAZUH_MODULES_ID.GDPR,
          name: WAZUH_MODULES[WAZUH_MODULES_ID.GDPR].title,
          buttons: regulatoryComplianceButtons,
          component: RegulatoryComplianceGDPR,
        },
        {
          id: WAZUH_MODULES_ID.HIPAA,
          name: WAZUH_MODULES[WAZUH_MODULES_ID.HIPAA].title,
          buttons: regulatoryComplianceButtons,
          component: RegulatoryComplianceHIPAA,
        },
        {
          id: WAZUH_MODULES_ID.ISO_27001,
          name: WAZUH_MODULES[WAZUH_MODULES_ID.ISO_27001].title,
          buttons: regulatoryComplianceButtons,
          component: RegulatoryComplianceISO27001,
        },
        {
          id: WAZUH_MODULES_ID.NIS2,
          name: WAZUH_MODULES[WAZUH_MODULES_ID.NIS2].title,
          buttons: regulatoryComplianceButtons,
          component: RegulatoryComplianceNIS2,
        },
        {
          id: WAZUH_MODULES_ID.NIST_800_53,
          name: WAZUH_MODULES[WAZUH_MODULES_ID.NIST_800_53].title,
          buttons: regulatoryComplianceButtons,
          component: RegulatoryComplianceNIST80053,
        },
        {
          id: WAZUH_MODULES_ID.NIST_800_171,
          name: WAZUH_MODULES[WAZUH_MODULES_ID.NIST_800_171].title,
          buttons: regulatoryComplianceButtons,
          component: RegulatoryComplianceNIST800171,
        },
        {
          id: WAZUH_MODULES_ID.TSC,
          name: WAZUH_MODULES[WAZUH_MODULES_ID.TSC].title,
          buttons: regulatoryComplianceButtons,
          component: RegulatoryComplianceTSC,
        },
      ],
      availableFor: ['manager', 'agent'],
    },
    ButtonAboutRegulatoryCompliance,
  ),
  software: {
    notModule: true,
  },

  network: {
    notModule: true,
  },
  processes: {
    notModule: true,
  },
  configuration: {
    notModule: true,
  },
  stats: {
    notModule: true,
  },
};
