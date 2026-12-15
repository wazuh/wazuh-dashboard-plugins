import { i18n } from '@osd/i18n';
import React, { useMemo } from 'react';
import { getCore } from '../../../../kibana-services';
import { PatternDataSourceFilterManager } from '../../data-source';
import { withWrapComponent } from '../../hocs';
import { WazuhFlyoutDiscoverNewFilterManager } from '../../wazuh-discover/wz-flyout-discover';
import { EuiFlexGroup, EuiFlexItem, EuiLink } from '@elastic/eui';
import { TAB_VIEW_ID_EVENTS } from '../../../../../common/constants';
import { AppState } from '../../../../react-services/app-state';

const generatePathNavigate = ({
  document,
  indexPattern,
  agent,
  applicationId,
  applicationTab,
  getSpecificFilters,
}) => {
  const specificFilters = getSpecificFilters
    ? getSpecificFilters({ document, indexPattern, agent })
    : [];

  const agentId = agent?.id;

  const predefinedFilters =
    PatternDataSourceFilterManager.filtersToURLFormat(specificFilters);

  const destURL = getCore().application.getUrlForApp(applicationId, {
    path: `#/overview/?${[
      `tab=${applicationTab}`,
      `tabView=${TAB_VIEW_ID_EVENTS}`,
      agentId && `agentId=${agentId}`,
      `_a=${predefinedFilters}`,
    ]
      .filter(Boolean)
      .join('&')}`,
  });

  return destURL;
};

export const WazuhFlyoutDiscoverNewFilterManagerRecentEvents =
  withWrapComponent(
    ({
      children,
      document,
      agent,
      applicationId,
      applicationTab,
      recentEventsSpecificFilters,
    }) => {
      const href = useMemo(() => {
        const patternId = AppState.getCurrentPattern();
        return generatePathNavigate({
          document,
          agent,
          indexPattern: { id: patternId },
          applicationId,
          applicationTab,
          getSpecificFilters: recentEventsSpecificFilters,
        });
      }, [document, agent]);

      return (
        <>
          {children}
          <EuiFlexGroup>
            <EuiFlexItem grow={false}>
              <EuiLink
                href={href}
                external
                target='_blank'
                rel='noopener noreferrer'
              >
                {i18n.translate(
                  'wazuh.common.wazuhDataGrid.exploreEventsLink',
                  { defaultMessage: 'Explore events' },
                )}
              </EuiLink>
            </EuiFlexItem>
          </EuiFlexGroup>
        </>
      );
    },
  )(WazuhFlyoutDiscoverNewFilterManager);
