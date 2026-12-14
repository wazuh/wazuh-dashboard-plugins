import React from 'react';
import {
  withDataSourceFetchSearchBar,
  withErrorBoundary,
  withInjectProps,
} from '../hocs';
import { LoadingSearchbarProgress } from '../loading-searchbar-progress/loading-searchbar-progress';
import { useReportingCommunicateSearchContext } from '../hooks/use-reporting-communicate-search-context';
import { WzSearchBar, ManagedFilter } from '../search-bar';
import { DiscoverNoResults } from '../no-results/no-results';
import { SampleDataWarning } from '../../visualize/components';
import { compose } from 'redux';
import DashboardRenderer from './dashboard-renderer/dashboard-renderer';
import classnames from 'classnames';
import { QueryErrorPrompt } from '../query-error';
import {
  DisplayFieldFormats,
  useDisplayFieldFormats,
} from './use-display-field-formats';

export const Dashboard = props => {
  useDisplayFieldFormats(
    props.dataSource.dataSource?.indexPattern,
    props.displayFieldFormats,
  );

  const hasPinnedAgent = Boolean(
    props.dataSource.dataSource?.getPinnedAgentFilter()?.length,
  );

  // This is not used by the SCA dashboard.
  useReportingCommunicateSearchContext({
    isSearching: props.dataSource.dataSource.isLoading,
    // A failed search keeps the previous hits, so report none while it shows.
    totalResults: props.dataSourceAction?.error
      ? 0
      : props.dataSourceAction?.data?.hits?.total ?? 0,
    indexPattern: props.dataSource.dataSource?.indexPattern,
    dashboardSavedObjectId: hasPinnedAgent
      ? props.getDashboardPanels[0].agentDashboardId
      : props.getDashboardPanels[0].dashboardId,
    filters: props.dataSource.fetchFilters,
    query: props.dataSource.query,
    time: {
      from: props.dataSource.searchBarProps.dateRangeFrom,
      to: props.dataSource.searchBarProps.dateRangeTo,
    },
  });

  const fetchError = props.dataSourceAction?.error;
  const shouldHideDashboard =
    Boolean(fetchError) ||
    !Boolean(props.dataSourceAction?.data?.hits?.total > 0);

  return (
    <>
      <WzSearchBar
        appName='dashboard-searchbar'
        {...props.dataSource.searchBarProps}
        fixedFilters={props.dataSource.fixedFilters}
        showDatePicker={Boolean(
          props.dataSource.dataSource.indexPattern.timeFieldName,
        )}
        showQueryInput={true}
        showQueryBar={true}
      />
      {fetchError ? (
        <QueryErrorPrompt
          error={fetchError}
          indexPatternTitle={props.dataSource.dataSource.indexPattern.title}
        />
      ) : null}
      {!fetchError && props.dataSourceAction?.data?.hits?.total === 0
        ? props.emptyState ?? <DiscoverNoResults showLegacyAgentNotice />
        : null}
      <div>
        {props.sampleDataWarningCategories && (
          <div
            className={classnames({
              'wz-no-display': shouldHideDashboard,
            })}
          >
            <SampleDataWarning
              categoriesSampleData={props.sampleDataWarningCategories}
            />
          </div>
        )}

        <div className='wz-dashboard-responsive' id='dashboardViewport'>
          {props.getDashboardPanels.map(
            ({ dashboardId, agentDashboardId, className = '' }, index) => {
              const dashboard = (
                <DashboardRenderer
                  key={index}
                  dashboardId={dashboardId}
                  agentDashboardId={agentDashboardId}
                  className={classnames(className, {
                    'wz-dashboard-hide-tables-pagination-export-csv-controls':
                      true,
                    'wz-no-display': shouldHideDashboard,
                  })}
                  hasPinnedAgent={Boolean(
                    props.dataSource.dataSource?.getPinnedAgentFilter()?.length,
                  )}
                  config={{
                    dataSource: props.dataSource,
                  }}
                />
              );

              if (className) {
                /* Add a wrapper div with the className to apply styles that allow to overwrite
                some styles using CSS selectors */
                return (
                  <div className={className} key={index}>
                    {dashboard}
                  </div>
                );
              }

              return dashboard;
            },
          )}
        </div>
      </div>
    </>
  );
};

/**
 * Create a dashboard component using minimal dependencies: datasource, sample data warning
 * categories, dashboard panels creator and dashboard metadata.
 *
 * This renders a search bar with a dashboard. Communicate the state with Generate Report button.
 * An optional `emptyState` replaces the default no results callout, so a module can explain why
 * it has no data yet. Optional `displayFieldFormats` are applied to the index pattern while the
 * dashboard is shown, so its panels render those fields with them.
 * @param param0
 * @returns
 */
export const createDashboard = ({
  DataSource,
  DataSourceRepositoryCreator,
  sampleDataWarningCategories,
  getDashboardPanels,
  managedFilters,
  emptyState,
  displayFieldFormats,
}: {
  DataSource: any;
  DataSourceRepositoryCreator: any;
  sampleDataWarningCategories?: string[];
  managedFilters?: {
    [key: string]: ManagedFilter;
  };
  getDashboardPanels: Array<{
    dashboardId: string;
    agentDashboardId?: string;
    className?: string;
  }>;
  /** Rendered instead of the default no results callout when the search has no hits. */
  emptyState?: React.ReactNode;
  /** Formats of the fields the panels render, applied while the dashboard is shown. */
  displayFieldFormats?: DisplayFieldFormats;
}) =>
  compose(
    withErrorBoundary,
    withInjectProps({
      sampleDataWarningCategories,
      getDashboardPanels,
      managedFilters,
      emptyState,
      displayFieldFormats,
    }),
    withDataSourceFetchSearchBar({
      DataSource,
      DataSourceRepositoryCreator,
      nameProp: 'dataSource',
      searchBarManagedFiltersSpec: managedFilters,
      mapRequestParams: ({ dataSource, dependencies }) => {
        const [, , query, dateRangeFrom, dateRangeTo] = dependencies;
        return {
          query: JSON.parse(query),
          // Add conditionally the date range if the index pattern has a time field
          ...(dataSource.dataSource.indexPattern.timeFieldName
            ? {
                dateRange: {
                  from: dateRangeFrom,
                  to: dateRangeTo,
                },
              }
            : {}),
        };
      },
      mapFetchActionDependencies: props => [
        JSON.stringify(props.dataSource.fetchFilters),
        JSON.stringify(props.dataSource.searchBarProps.query),
        props.dataSource.searchBarProps.dateRangeFrom,
        props.dataSource.searchBarProps.dateRangeTo,
        props.dataSource.fingerprint,
        props.dataSource.searchBarProps.autoRefreshFingerprint,
      ],
      LoadingDataSourceComponent: LoadingSearchbarProgress,
    }),
  )(Dashboard);
