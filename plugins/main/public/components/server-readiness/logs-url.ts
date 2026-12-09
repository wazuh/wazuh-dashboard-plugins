import NavigationService from '../../react-services/navigation-service';
import { logs } from '../../utils/applications';

/** Query parameters the Logs page reads when it opens. */
export const LOGS_NODE_PARAM = 'node';
export const LOGS_SEARCH_PARAM = 'search';

/**
 * The Logs page of a node, with `search` in its search box. A daemon's name is searched, not
 * picked as a tag: modulesd writes most of its logs under sub-tags such as
 * `wazuh-manager-modulesd:content-updater`, which the exact tag filter leaves out.
 */
export const getServerLogsUrl = ({
  node,
  search,
}: {
  node?: string | null;
  search?: string;
}) => {
  const params = new URLSearchParams({ tab: 'logs' });
  if (node) {
    params.set(LOGS_NODE_PARAM, node);
  }
  if (search) {
    params.set(LOGS_SEARCH_PARAM, search);
  }
  return NavigationService.getInstance().getUrlForApp(logs.id, {
    path: `#/manager/?${params.toString()}`,
  });
};
