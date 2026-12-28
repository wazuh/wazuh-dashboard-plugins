import React from 'react';
import { TAB_VIEW_ID_EVENTS } from '../../../../common/constants';
import { ModulesDefaults } from '../modules/modules-defaults';
import { DashboardAWS } from '../../overview/amazon-web-services/dashboards/dashboard';
import { DashboardAzure } from '../../overview/azure/dashboards/dashboard';
import { DashboardGitHub } from '../../overview/github/dashboards/dashboard';
import { DashboardGoogleCloud } from '../../overview/google-cloud/dashboards/dashboard';
import { DashboardOffice365 } from '../../overview/office/dashboard/dashboard';
import { CLOUD_INTEGRATIONS } from './cloud-integrations';
import { IntegrationEmptyState } from './integration-empty-state';

/* Returns the settings, so the test reads the empty state of each dashboard. */
jest.mock('../dashboards/dashboard', () => ({
  createDashboard: (settings: unknown) => settings,
}));

jest.mock('../wazuh-discover/wz-discover', () => ({
  WazuhDiscover: () => null,
}));

interface WithEmptyState {
  emptyState?: React.ReactElement;
}

const getDashboardEmptyState = (dashboard: unknown) =>
  (dashboard as WithEmptyState).emptyState;

/* The Findings tab only wraps the element that receives the empty state. */
const getFindingsEmptyState = (module: { tabs: unknown[] }) => {
  const tab = (
    module.tabs as {
      id: string;
      component: () => React.ReactElement<WithEmptyState>;
    }[]
  ).find(({ id }) => id === TAB_VIEW_ID_EVENTS);
  return tab?.component().props.emptyState;
};

describe('pages of the cloud modules', () => {
  it.each([
    ['amazon-web-services', DashboardAWS, ModulesDefaults.aws],
    ['google-cloud', DashboardGoogleCloud, ModulesDefaults.gcp],
    ['github', DashboardGitHub, ModulesDefaults.github],
    ['office365', DashboardOffice365, ModulesDefaults.office],
    ['microsoft-graph-api', DashboardAzure, ModulesDefaults.microsoftGraphAPI],
  ] as const)(
    '%s shows the state of its integration in both tabs',
    (appId, dashboard, module) => {
      const expected = <IntegrationEmptyState {...CLOUD_INTEGRATIONS[appId]} />;

      expect(getDashboardEmptyState(dashboard)).toEqual(expected);
      expect(getFindingsEmptyState(module)).toEqual(expected);
    },
  );
});
