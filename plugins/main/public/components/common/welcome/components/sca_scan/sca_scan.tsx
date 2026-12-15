/*
 * Wazuh app - React component information about last SCA scan.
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

import React from 'react';
import { i18n } from '@osd/i18n';
import {
  EuiFlexGroup,
  EuiFlexItem,
  EuiPanel,
  EuiSpacer,
  EuiLoadingChart,
  EuiButtonIcon,
  EuiToolTip,
  EuiEmptyPrompt,
  EuiInMemoryTable,
} from '@elastic/eui';
import { Typography, TypographySize } from '../../../typography/typography';
import { getCore } from '../../../../../kibana-services';
import { withDataSourceFetch, withGuard, withPanel } from '../../../hocs';
import { compose } from 'redux';
import { configurationAssessment } from '../../../../../utils/applications';
import NavigationService from '../../../../../react-services/navigation-service';
import { RedirectAppLinks } from '../../../../../../../../src/plugins/opensearch_dashboards_react/public';
import { PinnedAgentManager } from '../../../../wz-agent-selector/wz-agent-selector-service';
import {
  SCAStatesDataSource,
  SCAStatesDataSourceRepository,
} from '../../../data-source/pattern/sca';
import { LoadingSearchbarProgress } from '../../../loading-searchbar-progress/loading-searchbar-progress';
import { CheckResult } from '../../../../overview/sca/utils/constants';
import { groupBy } from 'lodash';
import { decimalFormat } from '../../utils/helpers';
import {
  isLegacyAgent,
  LegacyAgentBadge,
  LegacyAgentUnavailable,
} from '../../../legacy-agent';

type ScaScanProps = {
  agent: { [key in string]: any };
};

const TOP_POLICIES_SIZE = 20;

const ScaScanHeader = ({ agent }) => {
  return (
    <EuiFlexGroup className='wz-section-sca-euiFlexGroup'>
      <EuiFlexItem>
        <EuiFlexGroup gutterSize='s' alignItems='center' responsive={false}>
          <EuiFlexItem grow={false}>
            <RedirectAppLinks application={getCore().application}>
              <Typography level='card'>
                {i18n.translate('wazuh.common.agentWelcomeScaScan.title', {
                  defaultMessage: 'Configuration Assessment',
                })}
              </Typography>
            </RedirectAppLinks>
          </EuiFlexItem>
          {isLegacyAgent(agent) ? (
            <EuiFlexItem grow={false}>
              <LegacyAgentBadge />
            </EuiFlexItem>
          ) : null}
        </EuiFlexGroup>
      </EuiFlexItem>
      <EuiFlexItem grow={false}>
        <RedirectAppLinks application={getCore().application}>
          <EuiToolTip
            position='top'
            content={i18n.translate(
              'wazuh.common.agentWelcomeScaScan.openApp',
              {
                defaultMessage: 'Open Configuration Assessment',
              },
            )}
          >
            <EuiButtonIcon
              iconType='popout'
              color='primary'
              className='EuiButtonIcon'
              onClick={() => {
                new PinnedAgentManager().pinAgent(agent);
              }}
              href={NavigationService.getInstance().getAppURL(
                configurationAssessment.id,
              )}
              aria-label={i18n.translate(
                'wazuh.common.agentWelcomeScaScan.openApp',
                {
                  defaultMessage: 'Open Configuration Assessment',
                },
              )}
            />
          </EuiToolTip>
        </RedirectAppLinks>
      </EuiFlexItem>
    </EuiFlexGroup>
  );
};

const ScaScanFetchingData = () => (
  <EuiFlexGroup justifyContent='center' alignItems='center'>
    <EuiFlexItem grow={false}>
      <div
        style={{
          display: 'block',
          textAlign: 'center',
          paddingTop: 100,
        }}
      >
        <EuiLoadingChart size='xl' />
      </div>
    </EuiFlexItem>
  </EuiFlexGroup>
);

const ScaScanTable = ({ dataSourceAction }) => {
  const { hits: policies = [] } = dataSourceAction.data || {};

  const columnsPolicies = [
    {
      field: 'name',
      name: i18n.translate('wazuh.common.agentWelcomeScaScan.columns.policy', {
        defaultMessage: 'Policy',
      }),
      width: '40%',
      sortable: true,
    },
    {
      field: 'pass',
      name: CheckResult.Passed,
      width: '10%',
      sortable: true,
    },
    {
      field: 'fail',
      name: CheckResult.Failed,
      width: '10%',
      sortable: true,
    },
    {
      field: 'score',
      name: i18n.translate('wazuh.common.agentWelcomeScaScan.columns.score', {
        defaultMessage: 'Score',
      }),
      width: '10%',
      sortable: true,
      render: score => {
        const scoreFormatter = decimalFormat();
        return `${scoreFormatter.convert(score)}`;
      },
    },
  ];

  return (
    <>
      <EuiFlexGroup alignItems='center' gutterSize='s'>
        <EuiFlexItem grow={false} responsive={false}>
          <Typography level='metric'>
            {i18n.translate(
              'wazuh.common.agentWelcomeScaScan.checksByPolicies',
              {
                defaultMessage: 'Checks by policies',
              },
            )}
          </Typography>
        </EuiFlexItem>
        <EuiFlexItem grow={false} responsive={false}>
          <Typography level='metric'>
            {i18n.translate('wazuh.common.agentWelcomeScaScan.topPolicies', {
              defaultMessage: '(top {size})',
              values: { size: TOP_POLICIES_SIZE },
            })}
          </Typography>
        </EuiFlexItem>
      </EuiFlexGroup>

      <EuiPanel style={{ marginTop: 16 }}>
        <EuiInMemoryTable
          columns={columnsPolicies}
          items={policies}
          loading={dataSourceAction.running}
          sorting={true}
          error={dataSourceAction.error}
          pagination={{
            hidePerPageOptions: true,
            pageSize: 5,
          }}
          cellProps={(item, column) => {
            if (column.field == 'name') {
              return {
                title: `${item.name} (${item.id})`,
              };
            }
          }}
        />
      </EuiPanel>
    </>
  );
};

const ScaScanNoData = () => {
  return (
    <>
      <EuiEmptyPrompt
        iconType='visVega'
        title={
          <h4>
            {i18n.translate('wazuh.common.agentWelcomeScaScan.noDataTitle', {
              defaultMessage:
                "You don't have Configuration Assessment scans in this agent.",
            })}
          </h4>
        }
        titleSize={TypographySize({ level: 'prompt' })}
        body={
          <>
            <p>
              {i18n.translate(
                'wazuh.common.agentWelcomeScaScan.noDataMessage',
                {
                  defaultMessage:
                    'Check your agent settings to generate scans.',
                },
              )}
            </p>
          </>
        }
      />
    </>
  );
};

const ScaScanBody = compose(
  withDataSourceFetch({
    DataSource: SCAStatesDataSource,
    DataSourceRepositoryCreator: SCAStatesDataSourceRepository,
    LoadingDataSourceComponent: LoadingSearchbarProgress,
    mapRequestParams() {
      return {
        aggs: {
          policy_id: {
            terms: {
              field: 'policy.id',
              size: TOP_POLICIES_SIZE,
            },
            aggs: {
              policy_name: {
                terms: {
                  field: 'policy.name',
                  size: 1,
                },
                aggs: {
                  check_result: {
                    terms: {
                      field: 'check.result',
                      size: 5,
                    },
                  },
                },
              },
            },
          },
        },
      };
    },
    mapResponse(response) {
      return {
        hits: response.aggregations?.policy_id.buckets.map(
          ({ key, policy_name: policyNameBuckets }) => {
            const [{ key: policy_name, check_result }] =
              policyNameBuckets.buckets;
            const {
              [CheckResult.Passed]: [{ doc_count: pass }] = [{ doc_count: 0 }],
              [CheckResult.Failed]: [{ doc_count: fail }] = [{ doc_count: 0 }],
            } = groupBy(check_result.buckets, 'key');

            const score = pass / Math.max(pass + fail, 1);
            return {
              id: key,
              name: policy_name,
              pass,
              fail,
              score,
            };
          },
        ),
      };
    },
    FetchingDataComponent: ScaScanFetchingData,
  }),
  withGuard(({ dataSourceAction }) => {
    return dataSourceAction.data?.hits?.length === 0;
  }, ScaScanNoData),
)(ScaScanTable);

export const ScaScan: React.FC<ScaScanProps> = withPanel({ paddingSize: 'm' })(
  (props: ScaScanProps) => {
    return (
      <>
        <ScaScanHeader agent={props.agent} />
        {isLegacyAgent(props.agent) ? (
          <>
            <EuiSpacer size='m' />
            <LegacyAgentUnavailable />
          </>
        ) : (
          <ScaScanBody agent={props.agent}></ScaScanBody>
        )}
      </>
    );
  },
);
