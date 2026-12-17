/*
 * Wazuh app - Component what renders Management/Logs
 * Copyright (C) 2015-2022 Wazuh, Inc.
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * Find more information about this on the LICENSE file.
 */
import React, { Component, Fragment } from 'react';
import {
  EuiButtonEmpty,
  EuiCallOut,
  EuiCodeBlock,
  EuiFlexGroup,
  EuiFlexItem,
  EuiPage,
  EuiPageBody,
  EuiPanel,
  EuiProgress,
  EuiSelect,
  EuiSpacer,
  EuiSwitch,
  EuiTextColor,
  EuiTitle,
} from '@elastic/eui';
import 'brace/mode/less';
import 'brace/theme/github';
import exportCsv from '../../../../../react-services/wz-csv';
import { getToasts } from '../../../../../kibana-services';
import { WzRequest } from '../../../../../react-services/wz-request';
import { formatUIDate } from '../../../../../react-services/time-service';
import {
  withGlobalBreadcrumb,
  withUserAuthorizationPrompt,
} from '../../../../../components/common/hocs';
import { compose } from 'redux';
import { UI_LOGGER_LEVELS } from '../../../../../../common/constants';
import { UI_ERROR_SEVERITIES } from '../../../../../react-services/error-orchestrator/types';
import { getErrorOrchestrator } from '../../../../../react-services/common-services';
import { WzFieldSearchDelay } from '../../../../../components/common/search';
import { logs } from '../../../../../utils/applications';
import NavigationService from '../../../../../react-services/navigation-service';
import {
  LOGS_NODE_PARAM,
  LOGS_SEARCH_PARAM,
} from '../../../../../components/server-readiness/logs-url';
import { i18n } from '@osd/i18n';

export default compose(
  withGlobalBreadcrumb([{ text: logs.breadcrumbLabel }]),
  withUserAuthorizationPrompt([
    { action: 'cluster:read', resource: 'node:id:*' },
  ]),
)(
  class WzLogs extends Component {
    constructor(props) {
      super(props);
      // Other views link here with a node and a search to start from.
      const params = NavigationService.getInstance().getParams();
      this.requestedNode = params.get(LOGS_NODE_PARAM) || '';
      const requestedSearch = params.get(LOGS_SEARCH_PARAM) || '';
      this.state = {
        isCluster: false,
        selectedDaemon: '',
        logLevelSelect: '',
        descendingSort: false,
        searchBarValue: requestedSearch,
        appliedSearch: requestedSearch,
        logsList: '',
        isLoading: false,
        offset: 0,
        selectedNode: '',
        logsPath: '',
        nodeList: [],
        totalItems: 0,
        daemonsList: [],
        loadingLogs: false,
        realTime: false,
      };
      this.ITEM_STYLE = { width: '300px' };
      this.HEIGHT_WITHOUT_CODE_EDITOR = 400;
    }

    async componentDidMount() {
      try {
        this.setState({ isLoading: true });

        const { nodeList, logsPath, selectedNode } = await this.getLogsPath();
        await this.initDaemonsList(logsPath);

        this.setState(
          {
            generatingCsv: false,
            selectedNode,
            selectedDaemon: 'all',
            logLevelSelect: 'all',
            realTime: false,
            descendingSort: false,
            offset: 0,
            totalItems: 0,
            logsPath,
            loadingLogs: false,
            nodeList,
          },
          async () => {
            await this.setFullLogs();
            this.setState({
              isLoading: false,
            });
          },
        );
      } catch (error) {
        this.setState({
          isLoading: false,
        });

        const options = {
          context: `${WzLogs.name}.componentDidMount`,
          level: UI_LOGGER_LEVELS.ERROR,
          severity: UI_ERROR_SEVERITIES.BUSINESS,
          store: true,
          error: {
            error: error,
            message: error.message || error,
            title: error.name || error,
          },
        };

        getErrorOrchestrator().handleError(options);
      }
    }

    componentWillUnmount() {
      clearInterval(this.realTimeInterval);
    }

    async initDaemonsList(logsPath) {
      try {
        const path = logsPath + '/summary';
        const responseLogsSummary = await WzRequest.apiReq('GET', path, {});
        const daemonsList = [
          'all',
          ...responseLogsSummary?.data?.data?.affected_items
            .map(logSummary => Object.keys(logSummary)[0])
            .sort(),
        ];
        this.setState({ daemonsList });
      } catch (error) {
        throw new Error(
          i18n.translate('wazuh.logs.logs.fetchDaemonsListError', {
            defaultMessage: 'Error fetching daemons list: {error}',
            values: { error: String(error) },
          }),
        );
      }
    }

    parseLogsToText(logs) {
      let result = '';
      logs.forEach(item => {
        result +=
          formatUIDate(item.timestamp) +
          ' ' +
          item.tag +
          ' ' +
          item.level.toUpperCase() +
          ' ' +
          item.description +
          '\n';
      });
      return result;
    }

    buildFilters(customOffset = 0) {
      let result = { limit: 100 };
      if (customOffset) {
        result['offset'] = customOffset;
      }
      if (this.state.logLevelSelect !== 'all')
        result['level'] = this.state.logLevelSelect;
      if (this.state.selectedDaemon !== 'all')
        result['tag'] = this.state.selectedDaemon;
      if (this.state.appliedSearch) result['search'] = this.state.appliedSearch;
      result['sort'] = `${this.state.descendingSort ? '-' : '+'}timestamp`;

      return result;
    }

    async getFullLogs(customOffset = 0, { asSystemRequest = false } = {}) {
      const { logsPath } = this.state;
      let result = '';
      let totalItems = 0;

      // Avoid attempts to send invalid requests if the logsPath variable
      // hasn't been intialized yet (caused by the onSearchBarSearch event).
      if (logsPath === '') {
        return result;
      }

      try {
        const tmpResult = await WzRequest.apiReq(
          'GET',
          logsPath,
          {
            params: this.buildFilters(customOffset),
          },
          { asSystemRequest },
        );
        const resultItems = tmpResult?.data?.data?.affected_items;
        totalItems = tmpResult?.data?.data?.total_affected_items;
        result = this.parseLogsToText(resultItems) || '';
      } catch (error) {
        throw new Error(
          i18n.translate('wazuh.logs.logs.fetchLogsError', {
            defaultMessage: 'Error fetching logs: {error}',
            values: { error: String(error) },
          }),
        );
      }

      this.setState({ totalItems });
      return result;
    }

    async setFullLogs({ asSystemRequest = false } = {}) {
      try {
        const result = await this.getFullLogs(0, { asSystemRequest });
        this.setState({ logsList: result, offset: 0 });
      } catch (error) {
        const options = {
          context: `${WzLogs.name}.setFullLogs`,
          level: UI_LOGGER_LEVELS.ERROR,
          severity: UI_ERROR_SEVERITIES.BUSINESS,
          store: true,
          error: {
            error: error,
            message: error.message || error,
            title: error.name || error,
          },
        };

        getErrorOrchestrator().handleError(options);
      }
    }

    /**
     * Returns an object with the path to request Wazuh logs, the list of nodes and the current selected node.
     */
    async getLogsPath() {
      try {
        let nodeList = '';
        let selectedNode = '';
        const nodeListTmp = await WzRequest.apiReq('GET', '/cluster/nodes', {});
        if (
          Array.isArray(nodeListTmp?.data?.data?.affected_items) &&
          nodeListTmp.data.data.affected_items.length > 0
        ) {
          nodeList = nodeListTmp.data.data.affected_items;
          const masterNode = nodeListTmp.data.data.affected_items.find(
            item => item.type === 'master',
          );
          const requestedNode = nodeListTmp.data.data.affected_items.find(
            item => item.name === this.requestedNode,
          );
          selectedNode =
            requestedNode?.name ||
            masterNode?.name ||
            nodeListTmp.data.data.affected_items[0].name;
          return {
            nodeList,
            logsPath: `/cluster/${selectedNode}/logs`,
            selectedNode: selectedNode,
          };
        }
      } catch (error) {
        throw new Error(
          i18n.translate('wazuh.logs.logs.buildLogsPathError', {
            defaultMessage: 'Error building logs path: {error}',
            values: { error: String(error) },
          }),
        );
      }
    }

    getDaemonsOptions() {
      const allDaemonsText = i18n.translate(
        'wazuh.logs.logs.allDaemonsOption',
        {
          defaultMessage: 'All daemons',
        },
      );
      return this.state.daemonsList.length > 0
        ? this.state.daemonsList.map(item => {
            return {
              value: item,
              text: item === 'all' ? allDaemonsText : item,
            };
          })
        : [{ value: 'all', text: allDaemonsText }];
    }

    getLogLevelOptions() {
      return [
        {
          value: 'all',
          text: i18n.translate('wazuh.logs.logs.allLogLevelsOption', {
            defaultMessage: 'All log levels',
          }),
        },
        {
          value: 'info',
          text: i18n.translate('wazuh.logs.logs.infoLevelOption', {
            defaultMessage: 'Info',
          }),
        },
        {
          value: 'error',
          text: i18n.translate('wazuh.logs.logs.errorLevelOption', {
            defaultMessage: 'Error',
          }),
        },
        {
          value: 'warning',
          text: i18n.translate('wazuh.logs.logs.warningLevelOption', {
            defaultMessage: 'Warning',
          }),
        },
        {
          value: 'critical',
          text: i18n.translate('wazuh.logs.logs.criticalLevelOption', {
            defaultMessage: 'Critical',
          }),
        },
        {
          value: 'debug',
          text: i18n.translate('wazuh.logs.logs.debugLevelOption', {
            defaultMessage: 'Debug',
          }),
        },
        {
          value: 'debug2',
          text: i18n.translate('wazuh.logs.logs.debug2LevelOption', {
            defaultMessage: 'Debug2',
          }),
        },
      ];
    }

    getNodeList() {
      try {
        if (this.state.nodeList && Array.isArray(this.state.nodeList)) {
          return this.state.nodeList.map(item => {
            return {
              value: item.name,
              text: i18n.translate('wazuh.logs.logs.nodeOption', {
                defaultMessage: '{name} ({type})',
                values: { name: item.name, type: item.type },
              }),
            };
          });
        } else {
          return false;
        }
      } catch (error) {
        const options = {
          context: `${WzLogs.name}.getNodeList`,
          level: UI_LOGGER_LEVELS.ERROR,
          severity: UI_ERROR_SEVERITIES.BUSINESS,
          store: true,
          error: {
            error: error,
            message: i18n.translate('wazuh.logs.logs.nodeListError', {
              defaultMessage: 'Error obtaining list of nodes.',
            }),
            title: error.name,
          },
        };

        getErrorOrchestrator().handleError(options);
      }
    }

    onDaemonChange = e => {
      this.setState(
        {
          selectedDaemon: e.target.value,
        },
        this.setFullLogs,
      );
    };

    onLogLevelChange = e => {
      this.setState(
        {
          logLevelSelect: e.target.value,
        },
        this.setFullLogs,
      );
    };

    onSortSwitchChange = e => {
      this.setState(
        {
          descendingSort: e.target.checked,
        },
        this.setFullLogs,
      );
    };

    onSelectNode = e => {
      this.setState(
        {
          selectedNode: e.target.value,
          logsPath: `/cluster/${e.target.value}/logs`,
        },
        this.setFullLogs,
      );
    };

    onSearchBarChange = e => {
      this.setState({
        searchBarValue: e,
      });
    };

    onSearchBarSearch = e => {
      this.setState(
        {
          appliedSearch: e,
        },
        this.setFullLogs,
      );
    };

    makeSearch() {
      this.setState(
        { appliedSearch: this.state.searchBarValue },
        this.setFullLogs,
      );
    }

    setRealTimeInterval() {
      if (this.state.realTime) {
        // The Realtime reads run with no user input: they are sent as system
        // requests so they don't keep the user's session alive.
        this.realTimeInterval = setInterval(
          () => this.setFullLogs({ asSystemRequest: true }),
          5000,
        );
      } else {
        clearInterval(this.realTimeInterval);
      }
    }

    switchRealTime() {
      this.setState(
        { realTime: !this.state.realTime },
        this.setRealTimeInterval,
      );
    }

    showToast = (color, title, time) => {
      getToasts().add({
        color: color,
        title: title,
        toastLifeTimeMs: time,
      });
    };

    exportFormatted = async () => {
      try {
        this.setState({ generatingCsv: true });
        this.showToast(
          'success',
          i18n.translate('wazuh.logs.logs.downloadToast', {
            defaultMessage: 'Your download should begin automatically...',
          }),
          3000,
        );
        const filters = this.buildFilters();

        await exportCsv(
          `/cluster/${this.state.selectedNode}/logs`,
          Object.keys(filters).map(filter => ({
            name: filter,
            value: filters[filter],
          })),
          `wazuh-${this.state.selectedNode}-ossec-log`,
        );
      } catch (error) {
        const options = {
          context: `${WzLogs.name}.exportFormatted`,
          level: UI_LOGGER_LEVELS.ERROR,
          severity: UI_ERROR_SEVERITIES.BUSINESS,
          store: true,
          error: {
            error: error,
            message: error.message,
            title: error.name,
          },
        };
        getErrorOrchestrator().handleError(options);
      }
      this.setState({ generatingCsv: false });
    };

    header() {
      const daemonsOptions = this.getDaemonsOptions();
      const logLevelOptions = this.getLogLevelOptions();
      const nodeList = this.getNodeList();

      return (
        <div>
          <EuiFlexGroup>
            <EuiFlexItem>
              <EuiTitle size={'m'}>
                <h2>
                  {i18n.translate('wazuh.logs.logs.title', {
                    defaultMessage: 'Logs',
                  })}
                </h2>
              </EuiTitle>
            </EuiFlexItem>
            <EuiFlexItem grow={false}>
              <EuiFlexGroup>
                <EuiFlexItem grow={false}>
                  <EuiButtonEmpty
                    iconType='importAction'
                    onClick={this.exportFormatted}
                    isLoading={this.state.generatingCsv}
                    isDisabled={!this.state.logsList}
                  >
                    {i18n.translate('wazuh.logs.logs.exportFormattedButton', {
                      defaultMessage: 'Export formatted',
                    })}
                  </EuiButtonEmpty>
                </EuiFlexItem>
              </EuiFlexGroup>
            </EuiFlexItem>
          </EuiFlexGroup>
          <EuiFlexGroup>
            <EuiFlexItem>
              <EuiTextColor color='subdued'>
                <p>
                  {i18n.translate('wazuh.logs.logs.description', {
                    defaultMessage: 'List and filter logs.',
                  })}
                </p>
              </EuiTextColor>
            </EuiFlexItem>
          </EuiFlexGroup>
          <EuiFlexGroup>
            <EuiFlexItem>
              <EuiFlexGroup>
                <EuiFlexItem grow={false}>
                  <EuiSelect
                    id='filterDaemon'
                    options={daemonsOptions}
                    value={this.state.selectedDaemon}
                    onChange={this.onDaemonChange}
                    aria-label={i18n.translate(
                      'wazuh.logs.logs.filterDaemonAriaLabel',
                      {
                        defaultMessage: 'Filter by daemon',
                      },
                    )}
                  />
                </EuiFlexItem>
                <EuiFlexItem grow={false}>
                  <EuiSelect
                    id='filterLogLevel'
                    options={logLevelOptions}
                    value={this.state.logLevelSelect}
                    onChange={this.onLogLevelChange}
                    aria-label={i18n.translate(
                      'wazuh.logs.logs.filterLogLevelAriaLabel',
                      { defaultMessage: 'Filter by log level' },
                    )}
                  />
                </EuiFlexItem>
                {this.state.selectedNode && (
                  <EuiFlexItem grow={false}>
                    <EuiSelect
                      id='selectNode'
                      options={nodeList}
                      value={this.state.selectedNode}
                      onChange={this.onSelectNode}
                      aria-label={i18n.translate(
                        'wazuh.logs.logs.selectNodeAriaLabel',
                        {
                          defaultMessage: 'Select node',
                        },
                      )}
                    />
                  </EuiFlexItem>
                )}
                <EuiFlexItem grow={false} style={{ paddingTop: '10px' }}>
                  <EuiSwitch
                    label={i18n.translate(
                      'wazuh.logs.logs.descendingSortLabel',
                      {
                        defaultMessage: 'Descending sort',
                      },
                    )}
                    checked={this.state.descendingSort}
                    onChange={this.onSortSwitchChange}
                  />
                </EuiFlexItem>
                <EuiFlexItem grow={false} style={{ paddingTop: '10px' }}>
                  <EuiSwitch
                    label={i18n.translate('wazuh.logs.logs.realtimeLabel', {
                      defaultMessage: 'Realtime',
                    })}
                    checked={this.state.realTime}
                    onChange={() => this.switchRealTime()}
                  />
                </EuiFlexItem>
              </EuiFlexGroup>
            </EuiFlexItem>
          </EuiFlexGroup>
          <EuiSpacer size={'s'} />
          <EuiFlexGroup>
            <EuiFlexItem>
              <WzFieldSearchDelay
                delay={500}
                initialValue={this.state.searchBarValue}
                onChange={this.onSearchBarChange}
                onSearch={this.onSearchBarSearch}
                placeholder={i18n.translate(
                  'wazuh.logs.logs.searchPlaceholder',
                  {
                    defaultMessage: 'Filter logs',
                  },
                )}
                aria-label={i18n.translate('wazuh.logs.logs.searchAriaLabel', {
                  defaultMessage: 'Filter logs',
                })}
                fullWidth
              />
            </EuiFlexItem>
          </EuiFlexGroup>
        </div>
      );
    }

    async loadExtraLogs() {
      this.setState({ loadingLogs: true });
      const customOffset = this.state.offset + 100;
      const result = await this.getFullLogs(customOffset);
      this.setState({
        offset: customOffset,
        logsList: this.state.logsList.concat(result),
        loadingLogs: false,
      });
    }

    logsTable() {
      return (
        <div>
          {(this.state.logsList && (
            <Fragment>
              <div className='code-block-log-viewer-container'>
                <EuiCodeBlock
                  fontSize='s'
                  paddingSize='m'
                  color='dark'
                  overflowHeight={
                    window.innerHeight - this.HEIGHT_WITHOUT_CODE_EDITOR
                  }
                >
                  {this.state.logsList}
                </EuiCodeBlock>
              </div>
              <EuiSpacer size='m' />
              {this.state.offset + 100 < this.state.totalItems && (
                <EuiFlexGroup justifyContent='center'>
                  <EuiFlexItem
                    grow={false}
                    style={{ marginTop: 0, marginBottom: 0 }}
                  >
                    <EuiButtonEmpty
                      iconType='refresh'
                      isLoading={this.state.loadingLogs}
                      isDisabled={this.state.loadingLogs}
                      onClick={
                        !this.state.loadingLogs
                          ? () => this.loadExtraLogs()
                          : undefined
                      }
                    >
                      {i18n.translate('wazuh.logs.logs.loadMoreButton', {
                        defaultMessage: 'Load more logs',
                      })}
                    </EuiButtonEmpty>
                  </EuiFlexItem>
                </EuiFlexGroup>
              )}
            </Fragment>
          )) || (
            <EuiCallOut
              color='warning'
              title={i18n.translate('wazuh.logs.logs.noResultsCallout', {
                defaultMessage: 'No results match your search criteria.',
              })}
              iconType='alert'
            />
          )}
        </div>
      );
    }

    render() {
      return (
        <EuiPage>
          <EuiPageBody>
            <EuiPanel paddingSize='l'>
              {this.header()}
              <EuiSpacer size={'m'} />
              {(!this.state.isLoading && this.logsTable()) || (
                <EuiFlexGroup alignItems='center' justifyContent='center'>
                  <EuiFlexItem>
                    <EuiSpacer />
                    <EuiProgress size='xs' color='primary' />
                  </EuiFlexItem>
                </EuiFlexGroup>
              )}
            </EuiPanel>
          </EuiPageBody>
        </EuiPage>
      );
    }
  },
);
