/*
 * Wazuh app - Mitre alerts components
 * Copyright (C) 2015-2022 Wazuh, Inc.
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * Find more information about this on the LICENSE file.
 */
import React, { useState, useEffect } from 'react';
import { i18n } from '@osd/i18n';
import {
  EuiButtonGroup,
  EuiFacetButton,
  EuiFlexGroup,
  EuiFlexGrid,
  EuiFlexItem,
  EuiTitle,
  EuiSpacer,
  EuiToolTip,
  EuiIcon,
  EuiLoadingSpinner,
} from '@elastic/eui';
import { FlyoutTechnique } from './components/flyout-technique/';
import './techniques.scss';
import { FlyoutOtherTechniques } from './components/flyout-other-techniques';
import { ITactic } from '../../';
import { withWindowSize } from '../../../../../common/hocs/withWindowSize';
import { WzRequest } from '../../../../../../react-services/wz-request';
import { WzFieldSearchDelay } from '../../../../../common/search';
import {
  DATA_SOURCE_FILTER_CONTROLLED_MITRE_ATTACK_RULE_ID,
  TAB_VIEW_ID_DASHBOARD,
  TAB_VIEW_ID_EVENTS,
  TAB_VIEW_NAME_DASHBOARD,
  TAB_VIEW_NAME_EVENTS,
  UI_LOGGER_LEVELS,
} from '../../../../../../../common/constants';
import { UI_ERROR_SEVERITIES } from '../../../../../../react-services/error-orchestrator/types';
import { getErrorOrchestrator } from '../../../../../../react-services/common-services';
import { tFilter, tSearchParams } from '../../../../../common/data-source';
import { tFilterParams } from '../../mitre';
import { getDataPlugin } from '../../../../../../kibana-services';
import { DiscoverNoResults } from '../../../../../common/no-results/no-results';

import {
  OTHER_AGGREGATION_KEY,
  OTHER_TECHNIQUES_BUCKETS_KEY,
  OTHER_TECHNIQUE_ID,
  buildOtherAggregation,
  buildOtherFilter,
  getListedTechniqueIds,
  getSelectedTacticIds,
} from './lib/other-technique';
import {
  getObsoleteStatus,
  isObjectShown,
  MitreObsoleteFields,
  ObsoleteStatus,
} from '../../../lib/obsolete-objects';
import {
  getObsoleteStatusDescription,
  ObsoleteIcon,
  ObsoleteLegend,
} from '../../../components/obsolete-object';

// Ids of the buttons that filter the list of techniques
const HIDE_WITHOUT_FINDINGS = 'hideWithoutFindings';
const SHOW_OBSOLETE = 'showObsolete';

const MITRE_ATTACK = 'mitre-attack';

type tTechniquesProps = {
  indexPatternId: string;
  tacticsObject: ITactic;
  selectedTactics: any;
  filterParams: tFilterParams;
  isLoading: boolean;
  fetchData: (params: Omit<tSearchParams, 'filters'>) => Promise<any>;
  onSelectedTabChanged: (tabId: string) => void;
};

type tTechniquesState = {
  techniquesCount: { key: string; doc_count: number }[];
  otherCount: number;
  otherBuckets: { key: string; doc_count: number }[];
  isOtherFlyoutVisible: boolean;
  isFlyoutVisible: Boolean;
  currentTechnique: string;
  hideAlerts: boolean;
  showObsolete: boolean;
  filteredTechniques: boolean | [string];
  searchText: string;
  mitreTechniques: [];
  hover: string;
};

export const Techniques = withWindowSize((props: tTechniquesProps) => {
  const {
    tacticsObject,
    selectedTactics,
    filterParams,
    isLoading,
    fetchData,
    indexPatternId,
    onSelectedTabChanged,
  } = props;

  const [state, setState] = useState<tTechniquesState>({
    isFlyoutVisible: false,
    techniquesCount: [],
    otherCount: 0,
    otherBuckets: [],
    isOtherFlyoutVisible: false,
    currentTechnique: '',
    hideAlerts: false,
    // Deprecated and revoked techniques without findings are hidden unless asked for
    showObsolete: false,
    filteredTechniques: false,
    searchText: '',
    mitreTechniques: [],
    hover: '',
  });

  const [isSearching, setIsSearching] = useState(false);
  const [loadingAlerts, setLoadingAlerts] = useState(false);

  const { isFlyoutVisible, techniquesCount, currentTechnique } = state;

  const getMitreRuleIdFilter = (value: string) => {
    const GROUP_KEY = 'wazuh.rule.mitre.technique.id';
    if (!value) return [];
    return [
      {
        meta: {
          index: indexPatternId,
          negate: false,
          disabled: false,
          alias: null,
          type: 'phrase',
          key: GROUP_KEY,
          value: value,
          params: {
            query: value,
            type: 'phrase',
          },
          controlledBy: DATA_SOURCE_FILTER_CONTROLLED_MITRE_ATTACK_RULE_ID,
        },
        query: {
          match: {
            [GROUP_KEY]: {
              query: value,
              type: 'phrase',
            },
          },
        },
        $state: {
          store: 'appState',
        },
      } as tFilter,
    ];
  };

  useEffect(() => {
    if (isLoading) {
      return;
    }
    buildMitreTechniquesFromApi();
  }, [isLoading]);

  // "Others" are the findings of the selected tactics with none of the listed
  // techniques
  const selectedTacticIds = getSelectedTacticIds(
    tacticsObject,
    selectedTactics,
  );
  const getListedIds = () =>
    getListedTechniqueIds(
      tacticsObject,
      selectedTactics,
      state.mitreTechniques,
    );
  const buildCurrentOtherFilter = () =>
    buildOtherFilter(indexPatternId, selectedTacticIds, getListedIds());
  // Compared by value: "select all" mutates the same selection object
  const selectedTacticsKey = selectedTacticIds.join();

  useEffect(() => {
    if (isLoading || isSearching) return;
    getTechniquesCount();
  }, [tacticsObject, isLoading, filterParams, isSearching, selectedTacticsKey]);

  const getTechniquesCount = async () => {
    try {
      if (!fetchData) {
        return;
      }
      const hasOther = selectedTacticIds.length > 0;
      const aggs = {
        techniques: {
          terms: {
            field: 'wazuh.rule.mitre.technique.id',
            size: 1000,
          },
        },
        ...(hasOther
          ? buildOtherAggregation(selectedTacticIds, getListedIds())
          : {}),
      };
      setLoadingAlerts(true);
      const results = await fetchData({
        query: filterParams?.query,
        dateRange: {
          from: filterParams?.time?.from || '',
          to: filterParams?.time?.to || '',
        },
        aggs,
      });
      const buckets = results.aggregations?.techniques?.buckets || [];
      const otherAggregation = results.aggregations?.[OTHER_AGGREGATION_KEY];
      setState({
        ...state,
        techniquesCount: buckets,
        otherCount: otherAggregation?.doc_count || 0,
        otherBuckets:
          otherAggregation?.[OTHER_TECHNIQUES_BUCKETS_KEY]?.buckets || [],
      });
      setLoadingAlerts(false);
    } catch (error) {
      const options = {
        context: `${Techniques.name}.getTechniquesCount`,
        level: UI_LOGGER_LEVELS.ERROR,
        severity: UI_ERROR_SEVERITIES.BUSINESS,
        store: true,
        display: true,
        error: {
          error: error,
          message: error.message || error,
          title: i18n.translate(
            'wazuh.mitreAttack.techniques.errorFetchingAlerts',
            {
              defaultMessage: 'Mitre alerts could not be fetched',
            },
          ),
        },
      };
      getErrorOrchestrator().handleError(options);
      setLoadingAlerts(false);
    }
  };

  const techniqueColumnsResponsive = () => {
    if (props && props?.windowSize) {
      return props.windowSize.width < 930
        ? 2
        : props.windowSize.width < 1200
        ? 3
        : 4;
    } else {
      return 4;
    }
  };

  const getMitreTechniques = async params => {
    try {
      return await WzRequest.apiReq('GET', '/mitre/techniques', { params });
    } catch (error) {
      const options = {
        context: `${Techniques.name}.getMitreTechniques`,
        level: UI_LOGGER_LEVELS.ERROR,
        severity: UI_ERROR_SEVERITIES.BUSINESS,
        store: true,
        display: true,
        error: {
          error: error,
          message: error.message || error,
          title: i18n.translate(
            'wazuh.mitreAttack.techniques.errorFetchingTechniques',
            {
              defaultMessage: 'Mitre techniques could not be fetched',
            },
          ),
        },
      };
      getErrorOrchestrator().handleError(options);
      return [];
    }
  };

  const buildMitreTechniquesFromApi = async () => {
    const limitResults = 500;
    const params = { limit: limitResults };
    setIsSearching(true);
    const output = await getMitreTechniques(params);
    const totalItems = (((output || {}).data || {}).data || {})
      .total_affected_items;
    let mitreTechniques = [];
    mitreTechniques.push(...output.data.data.affected_items);
    if (
      totalItems &&
      output.data &&
      output.data.data &&
      totalItems > limitResults
    ) {
      const extraResults = await Promise.all(
        Array(Math.ceil((totalItems - params.limit) / params.limit))
          .fill()
          .map(async (_, index) => {
            const response = await getMitreTechniques({
              ...params,
              offset: limitResults * (1 + index),
            });
            return response.data.data.affected_items;
          }),
      );
      mitreTechniques.push(...extraResults.flat());
    }
    setState({ ...state, mitreTechniques });
    setIsSearching(false);
  };

  const buildObjTechniques = techniques => {
    const techniquesObj = [];
    techniques.forEach(element => {
      const mitreObj = state.mitreTechniques.find(item => item.id === element);
      if (mitreObj) {
        const mitreTechniqueName = mitreObj.name;
        const mitreTechniqueID =
          mitreObj.source === MITRE_ATTACK
            ? mitreObj.external_id
            : mitreObj.references.find(item => item.source === MITRE_ATTACK)
                .external_id;
        mitreTechniqueID
          ? techniquesObj.push({
              id: mitreTechniqueID,
              name: mitreTechniqueName,
              status: {
                deprecated: mitreObj.deprecated,
                // eslint-disable-next-line camelcase
                revoked_by: mitreObj.revoked_by,
              },
            })
          : '';
      }
    });
    return techniquesObj;
  };

  const addFilter = filter => {
    const { filterManager } = getDataPlugin().query;
    const matchPhrase = {};
    matchPhrase[filter.key] = filter.value;
    const newFilter = {
      meta: {
        disabled: false,
        key: filter.key,
        params: { query: filter.value },
        type: 'phrase',
        negate: filter.negate || false,
        index: indexPatternId,
      },
      query: { match_phrase: matchPhrase },
      $state: { store: 'appState' },
    };
    filterManager.addFilters([newFilter]);
  };

  const addTechniqueFilter = (techniqueID: string) => {
    if (techniqueID === OTHER_TECHNIQUE_ID) {
      const { filterManager } = getDataPlugin().query;
      filterManager.addFilters([buildCurrentOtherFilter()]);
      return;
    }
    addFilter({
      key: 'wazuh.rule.mitre.technique.id',
      value: techniqueID,
      negate: false,
    });
  };

  const openDiscover = (e, techniqueID) => {
    addTechniqueFilter(techniqueID);
    onSelectedTabChanged(TAB_VIEW_ID_EVENTS);
  };

  const openDashboard = (e, techniqueID) => {
    addTechniqueFilter(techniqueID);
    onSelectedTabChanged(TAB_VIEW_ID_DASHBOARD);
  };

  const renderFacet = () => {
    let hash = {};
    let tacticsToRender: Array<any> = [];
    const currentTechniques = Object.keys(tacticsObject)
      .map(tacticsKey => ({
        tactic: tacticsKey,
        techniques: buildObjTechniques(tacticsObject[tacticsKey].techniques),
      }))
      .filter(tactic => selectedTactics[tactic.tactic])
      .map(tactic => tactic.techniques)
      .flat()
      .filter(
        (techniqueID, index, array) => array.indexOf(techniqueID) === index,
      );
    tacticsToRender = currentTechniques
      .filter(technique =>
        state.filteredTechniques
          ? state.filteredTechniques.includes(technique.id)
          : technique.id && hash[technique.id]
          ? false
          : (hash[technique.id] = true),
      )
      .map(technique => {
        return {
          id: technique.id,
          label: `${technique.id} - ${technique.name}`,
          status: technique.status as MitreObsoleteFields,
          quantity:
            (techniquesCount.find(item => item.key === technique.id) || {})
              .doc_count || 0,
        };
      })
      .filter(technique => (state.hideAlerts ? technique.quantity !== 0 : true))
      .filter(technique =>
        isObjectShown(technique.status, state.showObsolete, technique.quantity),
      );
    const otherLabel = i18n.translate(
      'wazuh.mitreAttack.techniques.other.label',
      {
        defaultMessage: 'Others',
      },
    );
    // "Others" is shown when a tactic is selected, it has findings (or the hide
    // switch is off) and it matches the search box (applied to the label)
    const searchedText = state.searchText?.trim().toLowerCase();
    const showOther =
      selectedTacticIds.length > 0 &&
      (!state.hideAlerts || state.otherCount > 0) &&
      (!searchedText || otherLabel.toLowerCase().includes(searchedText));
    const otherItem = showOther
      ? {
          id: OTHER_TECHNIQUE_ID,
          label: otherLabel,
          quantity: state.otherCount,
          isOther: true,
        }
      : undefined;
    // "Others" is sorted by count along with the techniques
    const itemsToRender = [
      ...tacticsToRender,
      ...(otherItem ? [otherItem] : []),
    ].sort((a, b) => b.quantity - a.quantity);
    const tacticsToRenderOrdered = itemsToRender.map((item, idx) => {
      const tooltipContent = item.isOther
        ? i18n.translate('wazuh.mitreAttack.techniques.other.tooltip', {
            defaultMessage:
              'View details of Others: the findings of the selected tactics that have none of the listed techniques',
          })
        : i18n.translate(
            'wazuh.mitreAttack.techniques.facet.viewDetailsTooltip',
            {
              defaultMessage: 'View details of {label} ({id})',
              values: { label: item.label, id: item.id },
            },
          );
      const obsoleteStatus = item.isOther
        ? undefined
        : getObsoleteStatus(item.status);
      const noFindingsTooltip = i18n.translate(
        'wazuh.mitreAttack.techniques.other.noFindingsTooltip',
        {
          defaultMessage:
            'There are no findings of the selected tactics outside the listed techniques',
        },
      );
      const isOtherEmpty = item.isOther && item.quantity === 0;
      return (
        <EuiFlexItem
          onMouseEnter={() => setState({ ...state, hover: item.id })}
          onMouseLeave={() => setState({ ...state, hover: '' })}
          key={idx}
          style={{
            border: '1px solid #8080804a',
            maxWidth: 'calc(25% - 8px)',
            maxHeight: 41,
          }}
        >
          <EuiFacetButton
            disabled={isOtherEmpty}
            style={{
              width: '100%',
              padding: '0 5px 0 5px',
              lineHeight: '40px',
              maxHeight: 40,
            }}
            quantity={item.quantity}
            className={'module-table'}
            onClick={() => {
              if (!item.isOther) {
                showFlyout(item.id);
              } else if (item.quantity > 0) {
                showOtherFlyout();
              }
            }}
          >
            {/* The label shrinks, so the status and the actions stay next to the count */}
            <span className='wz-mitre-technique'>
              <EuiToolTip
                position='top'
                content={
                  isOtherEmpty ? (
                    noFindingsTooltip
                  ) : (
                    <>
                      {tooltipContent}
                      {obsoleteStatus && (
                        <>
                          <br />
                          {getObsoleteStatusDescription(obsoleteStatus)}
                        </>
                      )}
                    </>
                  )
                }
                anchorClassName='wz-mitre-technique__label'
              >
                <span className='wz-mitre-technique__text'>{item.label}</span>
              </EuiToolTip>

              {obsoleteStatus && (
                <EuiToolTip
                  position='top'
                  content={getObsoleteStatusDescription(obsoleteStatus)}
                  anchorClassName='wz-mitre-technique__aside'
                >
                  <ObsoleteIcon item={item.status} />
                </EuiToolTip>
              )}

              {!item.isOther && state.hover === item.id && (
                <span className='wz-mitre-technique__aside'>
                  <EuiToolTip
                    position='top'
                    content={i18n.translate(
                      'wazuh.mitreAttack.techniques.facet.showInDashboardTooltip',
                      {
                        defaultMessage: 'Show {id} in {tabName}',
                        values: {
                          id: item.id,
                          tabName: TAB_VIEW_NAME_DASHBOARD,
                        },
                      },
                    )}
                  >
                    <EuiIcon
                      onClick={e => {
                        openDashboard(e, item.id);
                        e.stopPropagation();
                      }}
                      color='primary'
                      type='visualizeApp'
                    ></EuiIcon>
                  </EuiToolTip>
                  <EuiToolTip
                    position='top'
                    content={i18n.translate(
                      'wazuh.mitreAttack.techniques.facet.inspectInFindingsTooltip',
                      {
                        defaultMessage: 'Inspect {id} in {tabName}',
                        values: {
                          id: item.id,
                          tabName: TAB_VIEW_NAME_EVENTS,
                        },
                      },
                    )}
                  >
                    <EuiIcon
                      onClick={e => {
                        openDiscover(e, item.id);
                        e.stopPropagation();
                      }}
                      color='primary'
                      type='discoverApp'
                    ></EuiIcon>
                  </EuiToolTip>
                </span>
              )}
            </span>
          </EuiFacetButton>
        </EuiFlexItem>
      );
    });
    if (isSearching || loadingAlerts || isLoading) {
      return (
        <EuiFlexItem
          style={{ height: 'calc(100vh - 450px)', alignItems: 'center' }}
        >
          <EuiLoadingSpinner size='xl' />
        </EuiFlexItem>
      );
    }
    if (itemsToRender.length) {
      const obsoleteStatuses = tacticsToRender
        .map(technique => getObsoleteStatus(technique.status))
        .filter((status): status is ObsoleteStatus => Boolean(status));
      return (
        <>
          {obsoleteStatuses.length > 0 && (
            <>
              <ObsoleteLegend statuses={obsoleteStatuses} />
              <EuiSpacer size='s' />
            </>
          )}
          <EuiFlexGrid
            columns={techniqueColumnsResponsive()}
            gutterSize='s'
            style={{
              maxHeight: 'calc(100vh - 420px)',
              overflow: 'overlay',
              overflowX: 'hidden',
              paddingRight: 10,
            }}
          >
            {tacticsToRenderOrdered}
          </EuiFlexGrid>
        </>
      );
    } else {
      return (
        <DiscoverNoResults
          message={i18n.translate('wazuh.mitreAttack.techniques.noResults', {
            defaultMessage: 'No techniques found',
          })}
          description={i18n.translate(
            'wazuh.mitreAttack.techniques.noResultsDescription',
            {
              defaultMessage:
                'No MITRE ATT&CK technique matches the current search or filters. Try changing them.',
            },
          )}
        />
      );
    }
  };

  const onChange = searchValue => {
    if (!searchValue) {
      setState({ ...state, filteredTechniques: false, searchText: '' });
      setIsSearching(false);
    }
  };

  const onSearch = async searchValue => {
    try {
      if (searchValue) {
        setIsSearching(true);
        const response = await WzRequest.apiReq('GET', '/mitre/techniques', {
          params: {
            search: searchValue,
          },
        });
        const filteredTechniques = (
          ((response || {}).data || {}).data.affected_items || []
        ).map(
          item =>
            [item].filter(reference => reference.source === MITRE_ATTACK)[0]
              .external_id,
        );
        setState({
          ...state,
          filteredTechniques,
          searchText: searchValue,
        });
        setIsSearching(false);
      } else {
        setState({ ...state, filteredTechniques: false, searchText: '' });
        setIsSearching(false);
      }
    } catch (error) {
      const options = {
        context: `${Techniques.name}.onSearch`,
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
      setState({ ...state, filteredTechniques: false, searchText: '' });
      setIsSearching(false);
    }
  };

  const showFlyout = techniqueData => {
    setState({
      ...state,
      isFlyoutVisible: true,
      currentTechnique: techniqueData,
    });
  };

  const showOtherFlyout = () => {
    setState({ ...state, isOtherFlyoutVisible: true });
  };

  const onChangeOtherFlyout = (isOtherFlyoutVisible: boolean) => {
    setState({ ...state, isOtherFlyoutVisible });
  };

  const onChangeFlyout = (isFlyoutVisible: boolean) => {
    setState({ ...state, isFlyoutVisible });
  };

  const onListFilterChange = (id: string) => {
    if (id === HIDE_WITHOUT_FINDINGS) {
      setState({ ...state, hideAlerts: !state.hideAlerts });
    } else if (id === SHOW_OBSOLETE) {
      setState({ ...state, showObsolete: !state.showObsolete });
    }
  };

  return (
    <div style={{ padding: 10 }}>
      {/* The filters wrap below the title when there is no room for both */}
      <EuiFlexGroup wrap responsive={false} alignItems='center' gutterSize='m'>
        <EuiFlexItem grow={true}>
          <EuiTitle size='m'>
            <h2>
              {i18n.translate('wazuh.mitreAttack.techniques.title', {
                defaultMessage: 'Techniques',
              })}
            </h2>
          </EuiTitle>
        </EuiFlexItem>

        <EuiFlexItem grow={false}>
          <EuiButtonGroup
            legend={i18n.translate(
              'wazuh.mitreAttack.techniques.listFilters.legend',
              { defaultMessage: 'Techniques to list' },
            )}
            className='button-group-filter'
            data-test-subj='mitreTechniquesListFilters'
            type='multi'
            buttonSize='compressed'
            options={[
              {
                id: HIDE_WITHOUT_FINDINGS,
                label: i18n.translate(
                  'wazuh.mitreAttack.techniques.listFilters.onlyWithFindings',
                  { defaultMessage: 'Only with findings' },
                ),
                'data-test-subj': 'mitreTechniquesHideWithoutFindingsButton',
              },
              {
                id: SHOW_OBSOLETE,
                label: i18n.translate(
                  'wazuh.mitreAttack.techniques.listFilters.showObsolete',
                  { defaultMessage: 'Show deprecated and revoked' },
                ),
                'data-test-subj': 'mitreTechniquesShowObsoleteButton',
              },
            ]}
            idToSelectedMap={{
              [HIDE_WITHOUT_FINDINGS]: state.hideAlerts,
              [SHOW_OBSOLETE]: state.showObsolete,
            }}
            onChange={onListFilterChange}
          />
        </EuiFlexItem>
      </EuiFlexGroup>
      <EuiSpacer size='xs' />

      <WzFieldSearchDelay
        fullWidth={true}
        placeholder={i18n.translate(
          'wazuh.mitreAttack.techniques.search.placeholder',
          {
            defaultMessage: 'Filter techniques of selected tactic/s',
          },
        )}
        onChange={onChange}
        onSearch={onSearch}
        isClearable={true}
        aria-label={i18n.translate(
          'wazuh.mitreAttack.techniques.search.ariaLabel',
          {
            defaultMessage: 'Use aria labels when no actual label is in use',
          },
        )}
      />
      <EuiSpacer size='s' />

      <div>{renderFacet()}</div>

      {state.isOtherFlyoutVisible && (
        <FlyoutOtherTechniques
          onChangeFlyout={onChangeOtherFlyout}
          openDiscover={e => openDiscover(e, OTHER_TECHNIQUE_ID)}
          indexPatternId={indexPatternId}
          techniqueBuckets={state.otherBuckets}
          fetchFilters={[...filterParams.filters, buildCurrentOtherFilter()]}
        />
      )}

      {isFlyoutVisible && (
        <FlyoutTechnique
          onChangeFlyout={onChangeFlyout}
          currentTechnique={currentTechnique}
          filterParams={{
            filters: [
              ...filterParams.filters,
              ...getMitreRuleIdFilter(currentTechnique),
            ], // the flyout must receive the filters from the mitre global search bar
            query: filterParams.query,
            time: filterParams.time,
          }}
          openDiscover={e => openDiscover(e, currentTechnique)}
        />
      )}
    </div>
  );
});
