/*
 * Wazuh app - React component building the welcome screen of an agent.
 * version, OS, registration date, last keep alive.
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
import React, { Component, Fragment } from 'react';
import { i18n } from '@osd/i18n';
import {
  EuiPanel,
  EuiFlexItem,
  EuiFlexGroup,
  EuiSpacer,
  EuiButtonEmpty,
  EuiPage,
  EuiPopover,
  EuiToolTip,
  EuiButtonIcon,
  EuiPageBody,
} from '@elastic/eui';
import {
  FimEventsTable,
  ScaScan,
  MitreTopTactics,
  RequirementVis,
} from './components';
import { AgentInfo } from './agent-info/agent-info';
import { MenuAgent } from './components/menu-agent';
import './welcome.scss';
import { WzDatePicker } from '../../../components/wz-date-picker';
import { TabVisualizations } from '../../../factories/tab-visualizations';
import { getChrome, getCore } from '../../../kibana-services';
import { withErrorBoundary, withGlobalBreadcrumb, withGuard } from '../hocs';
import { compose } from 'redux';
import { API_NAME_AGENT_STATUS } from '../../../../common/constants';
import { PromptAgentNeverConnected } from '../../agents/prompts';
import { WzButton } from '../buttons';
import {
  configurationAssessment,
  fileIntegrityMonitoring,
  endpointSummary,
  mitreAttack,
  threatHunting,
  vulnerabilityDetection,
} from '../../../utils/applications';
import { RedirectAppLinks } from '../../../../../../src/plugins/opensearch_dashboards_react/public';
import { FindingsCount } from './dashboard/findings-count';
import { IntlProvider } from 'react-intl';
import { ButtonExploreAgent } from '../../wz-agent-selector/button-explore-agent';
import NavigationService from '../../../react-services/navigation-service';
import VulsPanel from './components/vuls_panel/vuls_welcome_panel';
import { AgentTabs } from '../../endpoints-summary/agent/agent-tabs';
import { InventoryMetrics } from '../../agents/syscollector/components';
import { Typography } from '../typography/typography';
import { isLegacyAgent, LegacyAgentBanner } from '../legacy-agent';
import {
  getAgentPinnedApplications,
  sanitizePinnedApplications,
} from './utils/pinned-applications';

export const AgentsWelcome = compose(
  withErrorBoundary,
  withGlobalBreadcrumb(({ agent }) => {
    return [
      {
        text: endpointSummary.breadcrumbLabel,
        href: NavigationService.getInstance().getUrlForApp(endpointSummary.id, {
          path: `#/agents-preview`,
        }),
      },
      ...(agent?.name
        ? [
            {
              text: `${agent.name}`,
              truncate: true,
            },
          ]
        : []),
    ];
  }),
  withGuard(
    props => props.agent.status === API_NAME_AGENT_STATUS.NEVER_CONNECTED,
    PromptAgentNeverConnected,
  ),
)(
  class AgentsWelcome extends Component {
    _isMount = false;
    sidebarSizeDefault;
    constructor(props) {
      super(props);

      this.offset = 275;

      this.sidebarSizeDefault = 320;

      this.state = {
        lastScans: [],
        isLoading: true,
        sortField: 'start_scan',
        sortDirection: 'desc',
        actionAgents: true, // Hide actions agents
        selectedRequirement: 'pci',
        menuAgent: [],
        isNarrowHeader: false,
        widthWindow: window.innerWidth,
        isLocked: false,
      };
    }

    /**
     * How many shortcuts fit is decided by CSS (`.wz-agent-pinned-applications`
     * in `welcome.scss`). Only the narrowest case, with no room for any of
     * them, is decided here.
     */
    updateWidth = () => {
      const menuSize =
        window.innerWidth -
        this.offset -
        (this.state.isLocked ? this.sidebarSizeDefault : 0);

      this.setState({
        isNarrowHeader: menuSize < 750,
        widthWindow: window.innerWidth,
      });
    };

    async componentDidMount() {
      this._isMount = true;
      this.updatePinnedApplications();
      this.updateWidth();
      const tabVisualizations = new TabVisualizations();
      tabVisualizations.removeAll();
      tabVisualizations.setTab('welcome');
      tabVisualizations.assign({
        welcome: 8,
      });

      this.drawerLokedSubscribtion = getChrome()
        .getIsNavDrawerLocked$()
        .subscribe(isLocked => {
          this.setState({ isLocked }, () => {
            this.updateWidth();
          });
        });
      window.addEventListener('resize', this.updateWidth); //eslint-disable-line
    }

    componentWillUnmount() {
      this.drawerLokedSubscribtion?.unsubscribe();
      window.removeEventListener('resize', this.updateWidth); //eslint-disable-line
    }

    updatePinnedApplications(applications) {
      let pinnedApplications;

      if (applications) {
        pinnedApplications = applications;
      } else {
        pinnedApplications = window.localStorage.getItem(
          'wz-menu-agent-apps-pinned',
        )
          ? JSON.parse(window.localStorage.getItem('wz-menu-agent-apps-pinned'))
          : [
              // Default pinned applications
              threatHunting.id,
              fileIntegrityMonitoring.id,
              configurationAssessment.id,
              mitreAttack.id,
              vulnerabilityDetection.id,
            ];
      }

      pinnedApplications = sanitizePinnedApplications(pinnedApplications);

      window.localStorage.setItem(
        'wz-menu-agent-apps-pinned',
        JSON.stringify(pinnedApplications),
      );
      this.setState({ menuAgent: pinnedApplications });
    }

    renderModules() {
      return (
        <Fragment>
          <EuiFlexItem grow={false} className='wz-agent-pinned-applications'>
            {getAgentPinnedApplications(
              this.state.menuAgent,
              this.props.agent,
            ).map(application => (
              <RedirectAppLinks
                key={application.id}
                application={getCore().application}
              >
                <EuiButtonEmpty
                  href={NavigationService.getInstance().getAppURL(
                    application.id,
                  )}
                  style={{ cursor: 'pointer' }}
                >
                  <span>{application.title}&nbsp;</span>
                </EuiButtonEmpty>
              </RedirectAppLinks>
            ))}
          </EuiFlexItem>
          <EuiFlexItem grow={false} style={{ marginTop: 7 }}>
            {this.renderApplicationsPopover(
              i18n.translate(
                'wazuh.common.agentWelcomeHeader.moreApplications',
                {
                  defaultMessage: 'More...',
                },
              ),
            )}
          </EuiFlexItem>
        </Fragment>
      );
    }

    renderApplicationsPopover(buttonLabel) {
      return (
        <EuiPopover
          button={
            <EuiButtonEmpty
              iconSide='right'
              iconType='arrowDown'
              onClick={() =>
                this.setState({ switchModule: !this.state.switchModule })
              }
            >
              {buttonLabel}
            </EuiButtonEmpty>
          }
          isOpen={this.state.switchModule}
          closePopover={() => this.setState({ switchModule: false })}
          repositionOnScroll={false}
          anchorPosition='downCenter'
        >
          <div style={{ maxWidth: 730 }}>
            <MenuAgent
              agent={this.props.agent}
              pinnedApplications={this.state.menuAgent}
              updatePinnedApplications={applications =>
                this.updatePinnedApplications(applications)
              }
              closePopover={() => {
                this.setState({ switchModule: false });
              }}
            />
          </div>
        </EuiPopover>
      );
    }

    renderTitle() {
      // Calculate if the header buttons should display the name or only the icon to be responsive

      return (
        <EuiFlexGroup
          justifyContent='spaceBetween'
          responsive={false}
          gutterSize='xs'
        >
          <EuiFlexItem className='wz-module-header-agent-title wz-module-header-agent-title-left'>
            <EuiFlexGroup responsive={false} gutterSize='xs'>
              {this.state.isNarrowHeader ? (
                <EuiFlexItem grow={false} style={{ marginTop: 7 }}>
                  {this.renderApplicationsPopover(
                    i18n.translate(
                      'wazuh.common.agentWelcomeHeader.applications',
                      {
                        defaultMessage: 'Applications',
                      },
                    ),
                  )}
                </EuiFlexItem>
              ) : (
                this.renderModules()
              )}
            </EuiFlexGroup>
          </EuiFlexItem>
          <EuiFlexItem grow={false} className='wz-module-header-agent-title'>
            <EuiFlexGroup responsive={false} gutterSize='none'>
              <EuiFlexItem
                grow={false}
                style={{ marginTop: 7, marginRight: '0.5rem' }}
              >
                <ButtonExploreAgent onUnpinAgent={this.props.unPinAgent} />
              </EuiFlexItem>
              <EuiFlexItem grow={false} style={{ marginTop: 7 }}></EuiFlexItem>
              <EuiFlexItem grow={false} style={{ marginTop: 7 }}>
                <WzButton
                  buttonType='empty'
                  iconType='stats'
                  onClick={() => this.props.switchTab(AgentTabs.STATS)}
                  className='wz-it-hygiene-header-button'
                  tooltip={
                    this.state.isNarrowHeader
                      ? {
                          position: 'bottom',
                          content: i18n.translate(
                            'wazuh.common.agentWelcomeHeader.stats',
                            { defaultMessage: 'Stats' },
                          ),
                        }
                      : undefined
                  }
                >
                  {this.state.isNarrowHeader
                    ? ''
                    : i18n.translate('wazuh.common.agentWelcomeHeader.stats', {
                        defaultMessage: 'Stats',
                      })}
                </WzButton>
              </EuiFlexItem>
              <EuiFlexItem grow={false} style={{ marginTop: 7 }}>
                <WzButton
                  buttonType='empty'
                  iconType='gear'
                  onClick={() => this.props.switchTab(AgentTabs.CONFIGURATION)}
                  className='wz-it-hygiene-header-button'
                  tooltip={
                    this.state.isNarrowHeader
                      ? {
                          position: 'bottom',
                          content: i18n.translate(
                            'wazuh.common.agentWelcomeHeader.configuration',
                            {
                              defaultMessage: 'Configuration',
                            },
                          ),
                        }
                      : undefined
                  }
                >
                  {this.state.isNarrowHeader
                    ? ''
                    : i18n.translate(
                        'wazuh.common.agentWelcomeHeader.configuration',
                        {
                          defaultMessage: 'Configuration',
                        },
                      )}
                </WzButton>
              </EuiFlexItem>
            </EuiFlexGroup>
          </EuiFlexItem>
        </EuiFlexGroup>
      );
    }

    onTimeChange = datePicker => {
      const { start: from, end: to } = datePicker;
      this.setState({ datePicker: { from, to } });
    };

    renderMitrePanel() {
      return (
        <Fragment>
          <EuiPanel paddingSize='m'>
            <EuiFlexGroup gutterSize='s' responsive={false}>
              <EuiFlexItem>
                <Typography level='section'>MITRE ATT&CK</Typography>
              </EuiFlexItem>
              <EuiFlexItem grow={false} style={{ alignSelf: 'center' }}>
                <EuiToolTip
                  position='top'
                  content={i18n.translate(
                    'wazuh.common.agentWelcomeMitre.openApp',
                    {
                      defaultMessage: 'Open MITRE ATT&CK',
                    },
                  )}
                >
                  <RedirectAppLinks application={getCore().application}>
                    <EuiButtonIcon
                      iconType='popout'
                      color='primary'
                      href={NavigationService.getInstance().getAppURL(
                        mitreAttack.id,
                      )}
                      aria-label={i18n.translate(
                        'wazuh.common.agentWelcomeMitre.openApp',
                        {
                          defaultMessage: 'Open MITRE ATT&CK',
                        },
                      )}
                    />
                  </RedirectAppLinks>
                </EuiToolTip>
              </EuiFlexItem>
            </EuiFlexGroup>
            <EuiSpacer size='m' />
            <EuiFlexGroup>
              <EuiFlexItem>
                <MitreTopTactics agentId={this.props.agent.id} />
              </EuiFlexItem>
            </EuiFlexGroup>
          </EuiPanel>
        </Fragment>
      );
    }

    renderCompliancePanel() {
      return (
        <RequirementVis
          agent={this.props.agent}
          width={200}
          height={200}
          innerRadius={70}
          outerRadius={100}
        />
      );
    }

    renderFindingCountVisualization() {
      return <FindingsCount />;
    }

    renderSCALastScan() {
      return (
        <EuiFlexGroup direction='column'>
          <EuiFlexItem>
            <ScaScan {...this.props} />
          </EuiFlexItem>
        </EuiFlexGroup>
      );
    }

    render() {
      const title = this.renderTitle();
      const responsiveGroupDirection =
        this.state.widthWindow < 1150 ? 'column' : 'row';

      return (
        <IntlProvider locale='en'>
          <div className='wz-module wz-module-welcome'>
            <div className='wz-module-header-agent-wrapper'>
              <div className='wz-module-header-agent-main'>{title}</div>
            </div>
            <div className='wz-module-agents-padding-responsive'>
              <EuiPage>
                <EuiPageBody component='div'>
                  <AgentInfo
                    agent={this.props.agent}
                    isCondensed={false}
                    hideActions={true}
                    {...this.props}
                  ></AgentInfo>
                  <EuiSpacer size='l' />
                  {isLegacyAgent(this.props.agent) ? (
                    <>
                      <LegacyAgentBanner />
                      <EuiSpacer size='l' />
                    </>
                  ) : null}
                  <EuiFlexGroup>
                    <EuiFlexItem>
                      <InventoryMetrics
                        agent={this.props.agent}
                      ></InventoryMetrics>
                    </EuiFlexItem>
                  </EuiFlexGroup>
                  <EuiFlexGroup>
                    <EuiFlexItem />
                    <EuiFlexItem
                      style={{
                        alignItems: 'flex-end',
                        marginTop: 10,
                        marginBottom: 10,
                      }}
                    >
                      {' '}
                      {/* TODO: Replace with SearchBar and replace implementation to get the time range in AgentView component*/}
                      <WzDatePicker condensed={true} onTimeChange={() => {}} />
                    </EuiFlexItem>
                  </EuiFlexGroup>
                  <EuiFlexGroup direction={responsiveGroupDirection}>
                    <EuiFlexItem
                      key={'Wazuh-App-Agents-Welcome-Findings-Evolution'}
                      grow={3}
                    >
                      {this.renderFindingCountVisualization()}
                    </EuiFlexItem>
                    <EuiFlexItem grow={3}>
                      <EuiFlexGroup>
                        <EuiFlexItem
                          key={'Wazuh-App-Agents-Welcome-MITRE-Top-Tactics'}
                          grow={3}
                        >
                          {this.renderMitrePanel()}
                        </EuiFlexItem>
                        <EuiFlexItem grow={3}>
                          {this.renderCompliancePanel()}
                        </EuiFlexItem>
                      </EuiFlexGroup>
                    </EuiFlexItem>
                  </EuiFlexGroup>
                  <EuiSpacer size='l' />
                  <EuiFlexGroup direction={responsiveGroupDirection}>
                    <EuiFlexItem>
                      <VulsPanel agent={this.props.agent} />
                    </EuiFlexItem>
                    <EuiFlexItem>{this.renderSCALastScan()}</EuiFlexItem>
                  </EuiFlexGroup>
                  <EuiSpacer size='l' />
                  <EuiFlexGroup>
                    <FimEventsTable agent={this.props.agent} />
                  </EuiFlexGroup>
                </EuiPageBody>
              </EuiPage>
            </div>
          </div>
        </IntlProvider>
      );
    }
  },
);
