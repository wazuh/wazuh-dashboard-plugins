import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { i18n } from '@osd/i18n';
import { I18nProvider } from '@osd/i18n/react';
import {
  EuiDataGrid,
  EuiPageTemplate,
  EuiToolTip,
  EuiButtonIcon,
  EuiDataGridCellValueElementProps,
  EuiFlexGroup,
  EuiFlyoutBody,
  EuiFlyoutHeader,
  EuiTitle,
  EuiButtonEmpty,
  EuiPanel,
} from '@elastic/eui';
import { SearchResponse } from '../../../../../../../../src/core/server';
import { HitsCounter } from '../../../../../kibana-integrations/discover/application/components/hits_counter/hits_counter';
import { formatNumWithCommas } from '../../../../../kibana-integrations/discover/application/helpers';
import { getWazuhCorePlugin } from '../../../../../kibana-services';
import {
  ErrorHandler,
  ErrorFactory,
  HttpError,
} from '../../../../../react-services/error-management';
import './inventory.scss';
import { inventoryTableDefaultColumns } from './config';
import {
  MAX_ENTRIES_PER_QUERY,
  getAllCustomRenders,
} from '../../../../common/data-grid/data-grid-service';
import { DiscoverNoResults } from '../../../../common/no-results/no-results';
import { LoadingSearchbarProgress } from '../../../../../../public/components/common/loading-searchbar-progress/loading-searchbar-progress';
// common components/hooks
import useSearchBar from '../../../../common/search-bar/use-search-bar';
import {
  useDataGrid,
  toEuiDataGridProps,
} from '../../../../common/data-grid/use-data-grid';
import {
  HideOnErrorInitializatingDataSource,
  PromptErrorInitializatingDataSource,
  withErrorBoundary,
} from '../../../../common/hocs';
import { exportSearchToCSV } from '../../../../common/data-grid/data-grid-service';
import { compose } from 'redux';
import { withVulnerabilitiesStateDataSource } from '../../common/hocs/validate-vulnerabilities-states-index-pattern';
import { ModuleEnabledCheck } from '../../common/components/check-module-enabled';
import {
  VulnerabilitiesDataSourceRepository,
  VulnerabilitiesDataSource,
  tParsedIndexPattern,
  PatternDataSource,
} from '../../../../common/data-source';
import { useDataSource } from '../../../../common/data-source/hooks';
import { IndexPattern } from '../../../../../../../../src/plugins/data/public';
import { wzDiscoverRenderColumns } from '../../../../common/wazuh-discover/render-columns';
import { DocumentViewTableAndJson } from '../../../../common/wazuh-discover/components/document-view-table-and-json';
import { useDocumentMutationSync } from '../../../../common/wazuh-discover/use-document-mutation-sync';
import { UnsavedChangesGuardedFlyout } from '../../../../common/unsaved-changes-guard';
import { caseManagementDocumentDetailsTabs } from '../../../../common/document-details/case-management';
import { CustomSearchBar } from '../../../../common/custom-search-bar';
import { DataGridVisibleColumnsSelector } from '../../../../common/wazuh-discover/components/visible-columns-selector';
import { SampleDataWarning } from '../../../../visualize/components';
import {
  WAZUH_SAMPLE_VULNERABILITIES,
  VULNERABILITIES_INVENTORY_DASHBOARD_ID,
  VULNERABILITIES_INVENTORY_AGENT_DASHBOARD_ID,
} from '../../../../../../common/constants';
import { vulnerabilityManagedFilters } from '../../common/vulnerability-managed-filters';
import RestoreStateColumnsButton from '../../../../common/wazuh-discover/components/restore-state-columns';
import managedFilters from './managed-filters';
import DashboardRenderer from '../../../../common/dashboards/dashboard-renderer/dashboard-renderer';
import { QueryErrorPrompt } from '../../../../common/query-error';
import { useDisplayFieldFormats } from '../../../../common/dashboards/use-display-field-formats';
import { vulnerabilitySeverityFieldFormats } from '../../common/severity-field-format';

const InventoryVulsComponent = () => {
  const {
    dataSource,
    filters,
    fetchFilters,
    fixedFilters,
    isLoading: isDataSourceLoading,
    fetchData,
    setFilters,
    error,
  } = useDataSource<tParsedIndexPattern, PatternDataSource>({
    DataSource: VulnerabilitiesDataSource,
    repository: new VulnerabilitiesDataSourceRepository(),
  });
  useDisplayFieldFormats(
    dataSource?.indexPattern,
    vulnerabilitySeverityFieldFormats,
  );
  const { searchBarProps, fingerprint } = useSearchBar({
    indexPattern: dataSource?.indexPattern as IndexPattern,
    filters,
    setFilters,
    managedFiltersSpec: vulnerabilityManagedFilters,
  });
  const { query } = searchBarProps;
  const [results, setResults] = useState<SearchResponse>({} as SearchResponse);
  const [fetchError, setFetchError] = useState<unknown>(undefined);
  const [inspectedHit, setInspectedHit] = useState<any>(undefined);
  // A case saved from the flyout patches the flyout and its grid row.
  const { onDocumentMutated } = useDocumentMutationSync({
    inspectedHit,
    setInspectedHit,
    setResults,
  });
  const [indexPattern, setIndexPattern] = useState<IndexPattern | undefined>(
    undefined,
  );
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const sideNavDocked = getWazuhCorePlugin().hooks.useDockedSideNav();

  const onClickInspectDoc = useMemo(
    () => (index: number) => {
      const rowClicked = results.hits.hits[index];
      setInspectedHit(rowClicked);
    },
    [results],
  );

  const DocViewInspectButton = ({
    rowIndex,
  }: EuiDataGridCellValueElementProps) => {
    const inspectHintMsg = i18n.translate(
      'wazuh.vulnerabilityDetection.inventory.inspectButton.tooltip',
      {
        defaultMessage: 'Inspect vulnerability details',
      },
    );
    return (
      <EuiToolTip content={inspectHintMsg}>
        <EuiButtonIcon
          onClick={() => onClickInspectDoc(rowIndex)}
          iconType='inspect'
          aria-label={inspectHintMsg}
        />
      </EuiToolTip>
    );
  };

  const dataGridProps = useDataGrid({
    moduleId: 'vulnerabilities-inventory',
    ariaLabelledBy: 'Vulnerabilities Inventory Table',
    defaultColumns: inventoryTableDefaultColumns,
    renderColumns: wzDiscoverRenderColumns,
    results,
    indexPattern: indexPattern as IndexPattern,
    DocViewInspectButton,
    filters,
    setFilters,
  });

  const { pagination, sorting, columnVisibility } = dataGridProps;

  const onClickExportResults = async () => {
    const params = {
      indexPattern: indexPattern as IndexPattern,
      filters: fetchFilters,
      query,
      fields: columnVisibility.visibleColumns,
      pagination: {
        pageIndex: 0,
        pageSize: results.hits.total,
      },
      sorting,
    };
    try {
      setIsExporting(true);
      await exportSearchToCSV(params);
    } catch (error) {
      const searchError = ErrorFactory.create(HttpError, {
        error,
        message: i18n.translate(
          'wazuh.vulnerabilityDetection.inventory.errorDownloadingCsv',
          {
            defaultMessage: 'Error downloading csv report',
          },
        ),
      });
      ErrorHandler.handleError(searchError);
    } finally {
      setIsExporting(false);
    }
  };

  useEffect(() => {
    if (isDataSourceLoading) {
      return;
    }
    setIndexPattern(dataSource?.indexPattern);
    // Ignore the response of a request that a newer one replaced.
    let ignore = false;
    fetchData({ query, pagination, sorting })
      .then(results => {
        if (ignore) {
          return;
        }
        setFetchError(undefined);
        setResults(results);
      })
      .catch(error => {
        if (ignore) {
          return;
        }
        // Drop stale hits so only the error prompt is shown
        setResults({} as SearchResponse);
        setFetchError(error);
        const searchError = ErrorFactory.create(HttpError, {
          error,
          message: i18n.translate(
            'wazuh.vulnerabilityDetection.inventory.errorFetchingData',
            {
              defaultMessage: 'Error fetching data',
            },
          ),
        });
        ErrorHandler.handleError(searchError);
      });
    return () => {
      ignore = true;
    };
  }, [
    /* FIX: If changing any filter and the results total is the same, the page is not reset to the
     initial page but it causes a request. This has a different behavior compared with the table
     used for Events. We should use the common logic for all the tables instead of creating new ones
     avoiding the differences in the stuff that should be common for all the tables.
     See the generic table plugins/main/public/components/common/wazuh-discover/table.tsx */
    JSON.stringify(fetchFilters),
    JSON.stringify(query),
    JSON.stringify(pagination),
    JSON.stringify(sorting),
    fingerprint,
  ]);

  const closeFlyoutHandler = () => setInspectedHit(undefined);

  return (
    <I18nProvider>
      <>
        <ModuleEnabledCheck />
        {/* TODO: Using a page template wrapping these components causes different y render position
        of data source error prompt. We should unify the different views. In the Dashboard tab, the
        same prompt is rendered at top of view */}
        <EuiPageTemplate
          className='vulsInventoryContainer'
          restrictWidth='100%'
          fullHeight={true}
          grow
          paddingSize='none'
          // The app root renders the main landmark
          pageContentProps={{ color: 'transparent', role: null }}
        >
          <>
            {isDataSourceLoading ? (
              <LoadingSearchbarProgress />
            ) : (
              <>
                <HideOnErrorInitializatingDataSource error={error}>
                  <CustomSearchBar
                    searchBarProps={{
                      ...searchBarProps,
                      showDatePicker: false,
                      showQueryInput: true,
                      showQueryBar: true,
                      showSaveQuery: true,
                    }}
                    indexPattern={dataSource?.indexPattern}
                    setFilters={setFilters}
                    fixedFilters={fixedFilters}
                    filterInputs={managedFilters}
                  />
                  <SampleDataWarning
                    categoriesSampleData={[WAZUH_SAMPLE_VULNERABILITIES]}
                  />
                </HideOnErrorInitializatingDataSource>
              </>
            )}
            {fetchError ? (
              <QueryErrorPrompt
                error={fetchError}
                indexPatternTitle={dataSource?.indexPattern?.title}
              />
            ) : null}
            {!isDataSourceLoading && results?.hits?.total === 0 ? (
              <DiscoverNoResults showLegacyAgentNotice />
            ) : null}
            {!isDataSourceLoading && results?.hits?.total > 0 ? (
              <div className='wz-dashboard-responsive'>
                <DashboardRenderer
                  dashboardId={VULNERABILITIES_INVENTORY_DASHBOARD_ID}
                  agentDashboardId={
                    VULNERABILITIES_INVENTORY_AGENT_DASHBOARD_ID
                  }
                  hasPinnedAgent={Boolean(
                    dataSource?.getPinnedAgentFilter?.()?.length,
                  )}
                  className='wz-dashboard-hide-tables-pagination-export-csv-controls'
                  config={{
                    dataSource: {
                      ...dataSource,
                      searchBarProps,
                      fetchFilters,
                      fingerprint,
                    },
                  }}
                />
              </div>
            ) : null}
            {!isDataSourceLoading && results?.hits?.total > 0 ? (
              <EuiPanel
                paddingSize='s'
                hasShadow={false}
                hasBorder={false}
                color='transparent'
              >
                <div className='vulsInventoryDataGrid'>
                  <EuiDataGrid
                    {...toEuiDataGridProps(dataGridProps)}
                    className={sideNavDocked ? 'dataGridDockedNav' : ''}
                    toolbarVisibility={{
                      showColumnSelector: { allowHide: false },
                      additionalControls: (
                        <>
                          <HitsCounter
                            hits={results?.hits?.total}
                            showResetButton={false}
                            tooltip={
                              results?.hits?.total &&
                              results?.hits?.total > MAX_ENTRIES_PER_QUERY
                                ? {
                                    ariaLabel: i18n.translate(
                                      'wazuh.vulnerabilityDetection.inventory.hitsLimitTooltip.ariaLabel',
                                      { defaultMessage: 'Info' },
                                    ),
                                    content: i18n.translate(
                                      'wazuh.vulnerabilityDetection.inventory.hitsLimitTooltip.content',
                                      {
                                        defaultMessage:
                                          'The query results has exceeded the limit of {maxEntries} hits. To provide a better experience the table only shows the first {maxEntries} hits.',
                                        values: {
                                          maxEntries: formatNumWithCommas(
                                            MAX_ENTRIES_PER_QUERY,
                                          ),
                                        },
                                      },
                                    ),
                                    iconType: 'iInCircle',
                                    position: 'top',
                                  }
                                : undefined
                            }
                          />
                          <EuiButtonEmpty
                            disabled={
                              results?.hits?.total === 0 ||
                              !columnVisibility?.visibleColumns?.length
                            }
                            size='xs'
                            iconType='exportAction'
                            color='text'
                            isLoading={isExporting}
                            className='euiDataGrid__controlBtn'
                            onClick={onClickExportResults}
                          >
                            {i18n.translate(
                              'wazuh.vulnerabilityDetection.inventory.exportFormattedButton',
                              {
                                defaultMessage: 'Export Formatted',
                              },
                            )}
                          </EuiButtonEmpty>

                          <RestoreStateColumnsButton
                            dataGridStatePersistenceManager={
                              dataGridProps.dataGridStatePersistenceManager
                            }
                          />

                          <DataGridVisibleColumnsSelector
                            availableColumns={dataGridProps.columnsAvailable}
                            columnVisibility={dataGridProps.columnVisibility}
                          />
                        </>
                      ),
                    }}
                  />
                </div>
              </EuiPanel>
            ) : null}
            {inspectedHit && (
              <UnsavedChangesGuardedFlyout
                onClose={closeFlyoutHandler}
                size='m'
              >
                <EuiFlyoutHeader>
                  <EuiTitle>
                    <h2>
                      {i18n.translate(
                        'wazuh.vulnerabilityDetection.inventory.detailsFlyout.title',
                        {
                          defaultMessage: 'Vulnerability details',
                        },
                      )}
                    </h2>
                  </EuiTitle>
                </EuiFlyoutHeader>
                <EuiFlyoutBody>
                  <EuiFlexGroup direction='column'>
                    <DocumentViewTableAndJson
                      document={inspectedHit}
                      indexPattern={indexPattern}
                      renderFields={getAllCustomRenders(
                        inventoryTableDefaultColumns,
                        wzDiscoverRenderColumns,
                      )}
                      filters={filters}
                      setFilters={setFilters}
                      onFilter={closeFlyoutHandler}
                      onDocumentMutated={onDocumentMutated}
                      additionalTabs={caseManagementDocumentDetailsTabs}
                    />
                  </EuiFlexGroup>
                </EuiFlyoutBody>
              </UnsavedChangesGuardedFlyout>
            )}
          </>
          {error && <PromptErrorInitializatingDataSource error={error} />}
        </EuiPageTemplate>
      </>
    </I18nProvider>
  );
};

export const InventoryVuls = compose(
  withErrorBoundary,
  withVulnerabilitiesStateDataSource,
)(InventoryVulsComponent);
