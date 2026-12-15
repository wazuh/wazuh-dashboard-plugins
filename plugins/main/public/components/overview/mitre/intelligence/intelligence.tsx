/*
 * Wazuh app - React component for showing the Mitre Att&ck intelligence.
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

import React, { useCallback, useState, useRef, useEffect } from 'react';
import { EuiPanel } from '@elastic/eui';

import { MitreAttackResources } from './resources';
import { ModuleMitreAttackIntelligenceLeftPanel } from './intelligence_left_panel';
import { ModuleMitreAttackIntelligenceRightPanel } from './intelligence_right_panel';
import { useAsyncAction, useRouterSearch } from '../../../common/hooks';
import { WzRequest } from '../../../../react-services';
import { PanelSplit } from '../../../common/panels';
import { withUserAuthorizationPrompt } from '../../../common/hocs';
import { compose } from 'redux';
import NavigationService from '../../../../react-services/navigation-service';
import { withCurrentObjectsFilter } from '../lib/obsolete-objects';

export const ModuleMitreAttackIntelligence = compose(
  withUserAuthorizationPrompt([{ action: 'mitre:read', resource: '*:*:*' }]),
)(() => {
  const paramTabRedirect = useRouterSearch().tabRedirect;
  const [selectedResource, setSelectedResource] = useState(
    paramTabRedirect || MitreAttackResources[0].id,
  );
  const [searchTermAllResources, setSearchTermAllResources] = useState('');
  const searchTermAllResourcesLastSearch = useRef('');
  const [resourceFilters, setResourceFilters] = useState({});
  const searchTermAllResourcesUsed = useRef(false);
  const searchTermAllResourcesAction = useAsyncAction(
    async searchTerm => {
      selectedResource !== null && setSelectedResource(null);
      searchTermAllResourcesUsed.current = true;
      searchTermAllResourcesLastSearch.current = searchTerm;
      const limitResults = 5;
      const fields = ['name', 'description', 'external_id'];
      return (
        await Promise.all(
          MitreAttackResources.map(async resource => {
            const response = await WzRequest.apiReq(
              'GET',
              resource.apiEndpoint,
              {
                // As in the tables, deprecated and revoked objects are left out
                params: withCurrentObjectsFilter(
                  {
                    ...(searchTerm
                      ? {
                          q: fields
                            .map(key => `${key}~${searchTerm}`)
                            .join(','),
                        }
                      : {}),
                    limit: limitResults,
                  },
                  resource.hasObsoleteObjects,
                ),
              },
            );
            return {
              id: resource.id,
              name: resource.label,
              fieldName: resource.fieldName,
              results: response?.data?.data?.affected_items,
              totalResults: response?.data?.data?.total_affected_items,
              loadMoreResults:
                response?.data?.data?.total_affected_items &&
                response?.data?.data?.total_affected_items > limitResults &&
                (() => {
                  setResourceFilters({
                    ...(searchTermAllResourcesLastSearch.current
                      ? {
                          q: fields
                            .map(
                              key =>
                                `${key}~${searchTermAllResourcesLastSearch.current}`,
                            )
                            .join(','),
                        }
                      : {}),
                  });
                  setSelectedResource(resource.id);
                }),
            };
          }),
        )
      ).filter(
        searchTermAllResourcesResponse =>
          searchTermAllResourcesResponse.results.length,
      );
    },
    [searchTermAllResources],
  );

  useEffect(() => {
    if (!paramTabRedirect) {
      NavigationService.getInstance().updateAndNavigateSearchParams({
        tabRedirect: selectedResource,
      });
    }
    setSelectedResource(paramTabRedirect);
  }, [paramTabRedirect]);

  const onSelectResource = useCallback(
    resourceID => {
      NavigationService.getInstance().updateAndNavigateSearchParams({
        tabRedirect: resourceID,
      });
      setResourceFilters({});
      setSelectedResource(prevSelectedResource =>
        prevSelectedResource === resourceID &&
        searchTermAllResourcesUsed.current
          ? null
          : resourceID,
      );
    },
    [searchTermAllResourcesUsed.current],
  );

  const onSearchTermAllResourcesChange = useCallback(searchTerm => {
    setSearchTermAllResources(searchTerm);
  }, []);

  return (
    <EuiPanel
      paddingSize='s'
      hasShadow={false}
      hasBorder={false}
      color='transparent'
    >
      <PanelSplit
        side={
          <ModuleMitreAttackIntelligenceLeftPanel
            onSearchTermAllResourcesChange={onSearchTermAllResourcesChange}
            onSearchTermAllResourcesSearch={searchTermAllResourcesAction.run}
            onSelectResource={onSelectResource}
            selectedResource={selectedResource}
          />
        }
        sideProps={{
          style: { width: '15%', minWidth: 145, overflowX: 'hidden' },
        }}
        content={
          <ModuleMitreAttackIntelligenceRightPanel
            results={searchTermAllResourcesAction.data}
            loading={searchTermAllResourcesAction.running}
            selectedResource={selectedResource}
            resourceFilters={resourceFilters}
          />
        }
        contentProps={{
          style: {
            maxHeight: 'calc(100vh - 255px)',
            overflowY: 'auto',
            overflowX: 'hidden',
          },
        }}
      />
    </EuiPanel>
  );
});
