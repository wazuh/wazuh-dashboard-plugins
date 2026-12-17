/*
 * Wazuh app - React component for showing the Mitre Att&ck resource items.
 *
 * Copyright (C) 2015-2022 Wazuh, Inc.
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * Find more information about this on the LICENSE file.
 */

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { i18n } from '@osd/i18n';
import { EuiButtonGroup } from '@elastic/eui';
import { TableWzAPI } from '../../../../components/common/tables';
import { WzRequest } from '../../../../react-services';
import { ModuleMitreAttackIntelligenceFlyout } from './resource_detail_flyout';
import { UI_LOGGER_LEVELS } from '../../../../../common/constants';
import { UI_ERROR_SEVERITIES } from '../../../../react-services/error-orchestrator/types';
import { getErrorOrchestrator } from '../../../../react-services/common-services';
import NavigationService from '../../../../react-services/navigation-service';
import { Route, Switch } from '../../../router-search';
import { withCurrentObjectsFilter } from '../lib/obsolete-objects';

// Id of the button that shows the deprecated and revoked objects
const SHOW_OBSOLETE = 'showObsolete';

type ModuleMitreAttackIntelligenceResourceProps = {
  label: string;
  searchBar: {
    wql: { options: Record<string, unknown>; suggestions: unknown };
  };
  apiEndpoint: string;
  tableColumnsCreator: () => unknown[];
  initialSortingField: string;
  resourceFilters: Record<string, string>;
  /** Whether the items can be deprecated or revoked (tactics cannot) */
  hasObsoleteObjects: boolean;
};

export const ModuleMitreAttackIntelligenceResource = ({
  label,
  searchBar,
  apiEndpoint,
  tableColumnsCreator,
  initialSortingField,
  resourceFilters,
  hasObsoleteObjects,
}: ModuleMitreAttackIntelligenceResourceProps) => {
  const [details, setDetails] = useState(null);
  const navigationService = NavigationService.getInstance();
  // Deprecated and revoked objects are hidden unless the user asks for them
  const [showObsolete, setShowObsolete] = useState(false);
  const [reload, setReload] = useState(0);
  // The table keeps the first fetchData it gets, so the switch is read through a ref
  const showObsoleteRef = useRef(showObsolete);

  const fetchData = useCallback(
    async (params: { q?: string }, { endpoint }: { endpoint: string }) => {
      const response = await WzRequest.apiReq('GET', endpoint, {
        params: withCurrentObjectsFilter(
          params,
          hasObsoleteObjects && !showObsoleteRef.current,
        ),
      });
      return response?.data?.data || {};
    },
    [hasObsoleteObjects],
  );

  const toggleShowObsolete = useCallback(() => {
    showObsoleteRef.current = !showObsoleteRef.current;
    setShowObsolete(showObsoleteRef.current);
    setReload(Date.now());
  }, []);

  const getMitreItemToRedirect = async (endpoint, body = {}) => {
    try {
      const res = await WzRequest.apiReq('GET', endpoint, body);
      const data = res?.data?.data.affected_items;
      setDetails(data[0]);
    } catch (error) {
      const options = {
        context: `${ModuleMitreAttackIntelligenceResource.name}.getMitreItemToRedirect`,
        level: UI_LOGGER_LEVELS.ERROR,
        severity: UI_ERROR_SEVERITIES.BUSINESS,
        store: true,
        display: true,
        error: {
          error: error,
          message: error.message || error,
          title: error.name || error,
        },
      };
      getErrorOrchestrator().handleError(options);
    }
  };

  useEffect(() => {
    const urlParams = navigationService.getParams();
    const hasRedirectTabParam = urlParams.has('tabRedirect');
    const hasIdToRedirectParam = urlParams.has('idToRedirect');
    const hasNameToRedirectParam = urlParams.has('nameToRedirect');
    if (hasRedirectTabParam && hasIdToRedirectParam) {
      const redirectTab = urlParams.get('tabRedirect');
      const idToRedirect = urlParams.get('idToRedirect');
      const endpoint = `/mitre/${redirectTab}?q=external_id=${idToRedirect}`;
      getMitreItemToRedirect(endpoint);
    } else if (hasRedirectTabParam && hasNameToRedirectParam) {
      const redirectTab = urlParams.get('tabRedirect');
      // The params parser does not decode values, so names keep their encoding
      const nameToRedirect = decodeURIComponent(
        urlParams.get('nameToRedirect'),
      );
      getMitreItemToRedirect(`/mitre/${redirectTab}`, {
        params: { q: `name=${nameToRedirect}` },
      });
    }
  }, [
    navigationService.getParams().has('tabRedirect'),
    navigationService.getParams().has('idToRedirect'),
    navigationService.getParams().has('nameToRedirect'),
  ]);

  const tableColumns = useMemo(() => tableColumnsCreator(), []);

  const closeFlyout = useCallback(() => {
    setDetails(null);
    NavigationService.getInstance().updateAndNavigateSearchParams({
      idToRedirect: null,
      nameToRedirect: null,
    });
  }, []);

  return (
    <>
      <TableWzAPI
        searchTable
        title={label}
        tableColumns={tableColumns}
        tableInitialSortingField={initialSortingField}
        endpoint={apiEndpoint}
        tablePageSizeOptions={[10, 15, 25, 50, 100]}
        filters={resourceFilters}
        fetchData={fetchData}
        reload={reload}
        actionButtons={
          hasObsoleteObjects ? (
            <EuiButtonGroup
              legend={i18n.translate(
                'wazuh.mitreAttack.intelligenceTable.listFilters.legend',
                { defaultMessage: 'Objects to list' },
              )}
              className='button-group-filter'
              type='multi'
              buttonSize='compressed'
              options={[
                {
                  id: SHOW_OBSOLETE,
                  label: i18n.translate(
                    'wazuh.mitreAttack.intelligenceTable.listFilters.showObsolete',
                    { defaultMessage: 'Show deprecated and revoked' },
                  ),
                  'data-test-subj': 'mitreIntelligenceShowObsoleteButton',
                },
              ]}
              idToSelectedMap={{ [SHOW_OBSOLETE]: showObsolete }}
              onChange={toggleShowObsolete}
            />
          ) : undefined
        }
        searchBarWQL={{
          options: searchBar.wql.options,
          suggestions: searchBar.wql.suggestions,
        }}
      />
      {details && (
        <Switch>
          <Route
            path='?tabRedirect=:tabRedirect&idToRedirect=:idToRedirect'
            render={() => (
              <ModuleMitreAttackIntelligenceFlyout
                details={details}
                closeFlyout={() => closeFlyout()}
                onSelectResource={setDetails}
              />
            )}
          />
          <Route
            path='?tabRedirect=:tabRedirect&nameToRedirect=:nameToRedirect'
            render={() => (
              <ModuleMitreAttackIntelligenceFlyout
                details={details}
                closeFlyout={() => closeFlyout()}
                onSelectResource={setDetails}
              />
            )}
          />
        </Switch>
      )}
    </>
  );
};
