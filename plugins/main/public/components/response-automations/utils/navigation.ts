import rison from 'rison-node';
import NavigationService from '../../../react-services/navigation-service';
import { WAZUH_ACTIVE_RESPONSES_PATTERN } from '../../../../common/constants';
import { activeResponses } from '../../../utils/applications';
import {
  FILTER_OPERATOR,
  PatternDataSourceFilterManager,
} from '../../common/data-source';

/**
 * Ids of the applications of other plugins, as literals because a plugin cannot import values from
 * another one. Alerting registers `monitors` or `alerting` depending on the navigation in use.
 */
const RESPONSES_APP_ID = 'active-responses';
const MONITORS_APP_ID = 'monitors';
const ALERTING_APP_ID = 'alerting';

type Applications = ReadonlyMap<string, unknown>;

const getAlertingAppId = (applications: Applications) =>
  [MONITORS_APP_ID, ALERTING_APP_ID].find(id => applications.has(id));

/** Whether the two plugins that store and run the automations are installed. */
export const isSupported = (applications: Applications): boolean =>
  applications.has(RESPONSES_APP_ID) && Boolean(getAlertingAppId(applications));

export const getMonitorUrl = (
  applications: Applications,
  monitorId: string,
): string =>
  NavigationService.getInstance().getUrlForApp(
    getAlertingAppId(applications) ?? ALERTING_APP_ID,
    { path: `#/monitors/${encodeURIComponent(monitorId)}` },
  );

/** Responses tab of Incident Response, filtered to the executions of one response. */
export const getRunsUrl = (responseName: string): string => {
  const state = rison.encode({
    filters: [
      PatternDataSourceFilterManager.createFilter(
        FILTER_OPERATOR.IS,
        'wazuh.active_response.name',
        responseName,
        WAZUH_ACTIVE_RESPONSES_PATTERN,
      ),
    ],
    query: { language: 'kuery', query: '' },
  });
  return NavigationService.getInstance().getUrlForApp(activeResponses.id, {
    path: `#overview/?tab=incident-response-dashboard&tabView=responses&_a=${state}&_g=(filters:!(),refreshInterval:(pause:!t,value:0),time:(from:now-3d,to:now))`,
  });
};

export type AutomationsView = 'list' | 'create' | 'edit';

interface ViewParams {
  view: AutomationsView;
  /** Automation to edit. */
  id?: string;
  /** Existing active response to connect to a new automation. */
  response?: string;
}

/** The open view lives in the URL, so the back button and a reload keep it. */
export const openView = ({ view, id, response }: ViewParams): void =>
  NavigationService.getInstance().updateAndNavigateSearchParams({
    view: view === 'list' ? null : view,
    id: id ?? null,
    response: response ?? null,
  });
