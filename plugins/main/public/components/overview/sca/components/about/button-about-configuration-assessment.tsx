import React from 'react';
import { i18n } from '@osd/i18n';
import { FormattedMessage } from '@osd/i18n/react';
import { EuiCode, EuiText } from '@elastic/eui';
import {
  TAB_NAMES,
  TAB_VIEW_NAME_DASHBOARD,
  TAB_VIEW_NAME_EVENTS,
  WAZUH_FINDINGS_PATTERN,
  WAZUH_SCA_PATTERN,
} from '../../../../../../common/constants';
import { DOCS_PATHS } from '../../../../../../common/services/docs-paths';
import {
  AboutFlyoutButton,
  AboutFlyoutDocsLink,
  AboutFlyoutTerms,
} from '../../../../common/flyouts/about-flyout-button';
import { getScaResultDefinitions } from '../../utils/result-definitions';

/** How to add custom policies. The policy files can't be created or uploaded from the dashboard. */
const CustomChecksGuide = () => (
  <EuiText size='s'>
    <p>
      <FormattedMessage
        id='wazuh.configurationAssessment.aboutFlyout.customChecksDescription'
        defaultMessage='To check your internal standards, write your own policy: a YAML file with the checks. See how to {link}. Then add it to:'
        values={{
          link: (
            <AboutFlyoutDocsLink
              path={DOCS_PATHS.configurationAssessmentCustomPolicies}
            >
              {i18n.translate(
                'wazuh.configurationAssessment.aboutFlyout.customChecksLink',
                { defaultMessage: 'create a custom policy' },
              )}
            </AboutFlyoutDocsLink>
          ),
        }}
      />
    </p>
    <ul>
      <li>
        <FormattedMessage
          id='wazuh.configurationAssessment.aboutFlyout.customChecksEndpoint'
          defaultMessage='{target} copy the file to the endpoint, enable it in the {ossecConf} file of the agent and restart the agent.'
          values={{
            target: (
              <strong>
                {i18n.translate(
                  'wazuh.configurationAssessment.aboutFlyout.customChecksEndpointTarget',
                  { defaultMessage: 'One endpoint:' },
                )}
              </strong>
            ),
            ossecConf: <EuiCode>ossec.conf</EuiCode>,
          }}
        />
      </li>
      <li>
        <FormattedMessage
          id='wazuh.configurationAssessment.aboutFlyout.customChecksGroup'
          defaultMessage='{target} copy the file to the folder of the group on the manager and enable it in the {agentConf} file of the group. See how to {link}.'
          values={{
            target: (
              <strong>
                {i18n.translate(
                  'wazuh.configurationAssessment.aboutFlyout.customChecksGroupTarget',
                  { defaultMessage: 'A group of endpoints:' },
                )}
              </strong>
            ),
            agentConf: <EuiCode>agent.conf</EuiCode>,
            link: (
              <AboutFlyoutDocsLink
                path={DOCS_PATHS.configurationAssessmentGroupPolicies}
              >
                {i18n.translate(
                  'wazuh.configurationAssessment.aboutFlyout.customChecksGroupLink',
                  { defaultMessage: 'add a policy to a group' },
                )}
              </AboutFlyoutDocsLink>
            ),
          }}
        />
      </li>
    </ul>
    <p>
      <FormattedMessage
        id='wazuh.configurationAssessment.aboutFlyout.customChecksRemoteCommands'
        defaultMessage='If the policy of a group runs commands, set {setting} in the {localInternalOptions} file of each agent. Without it, the checks that run commands show as Not applicable.'
        values={{
          setting: <EuiCode>sca.remote_commands=1</EuiCode>,
          localInternalOptions: <EuiCode>local_internal_options.conf</EuiCode>,
        }}
      />
    </p>
  </EuiText>
);

export const ButtonAboutConfigurationAssessment = () => (
  <AboutFlyoutButton
    title={i18n.translate('wazuh.configurationAssessment.aboutFlyout.title', {
      defaultMessage: 'About Configuration Assessment',
    })}
    testSubj='ConfigurationAssessment'
    docsPath={DOCS_PATHS.configurationAssessment}
    overview={
      <>
        <p>
          {i18n.translate(
            'wazuh.configurationAssessment.aboutFlyout.whatItChecks',
            {
              defaultMessage:
                'Configuration Assessment scans your endpoints against security policies, mostly based on the CIS benchmarks. Each check verifies one setting, such as a file permission, a running service or a registry value.',
            },
          )}
        </p>
        <p>
          {i18n.translate(
            'wazuh.configurationAssessment.aboutFlyout.whyItMatters',
            {
              defaultMessage:
                'Misconfigurations widen the attack surface of an endpoint. Fixing failed checks hardens it.',
            },
          )}
        </p>
      </>
    }
    terms={[
      {
        title: i18n.translate(
          'wazuh.configurationAssessment.aboutFlyout.statesTerm',
          { defaultMessage: 'States' },
        ),
        description: i18n.translate(
          'wazuh.configurationAssessment.aboutFlyout.statesDescription',
          {
            defaultMessage:
              'The current result of every check on each endpoint, reported by the agent scans. Used in the Dashboard and Inventory tabs.',
          },
        ),
      },
      {
        title: i18n.translate(
          'wazuh.configurationAssessment.aboutFlyout.findingsTerm',
          { defaultMessage: 'Findings' },
        ),
        description: i18n.translate(
          'wazuh.configurationAssessment.aboutFlyout.findingsDescription',
          {
            defaultMessage:
              'Security findings generated from Configuration Assessment events. A finding appears only when the result of a check differs between consecutive scans, so it can be empty even when States has data. Used in the Findings tab.',
          },
        ),
      },
    ]}
    extraSections={[
      {
        title: i18n.translate(
          'wazuh.configurationAssessment.aboutFlyout.resultsTitle',
          { defaultMessage: 'Results' },
        ),
        content: (
          <AboutFlyoutTerms
            terms={getScaResultDefinitions().map(({ term, description }) => ({
              title: term,
              description,
            }))}
          />
        ),
      },
      {
        title: i18n.translate(
          'wazuh.configurationAssessment.aboutFlyout.updatesTitle',
          { defaultMessage: 'When results update' },
        ),
        content: (
          <EuiText size='s'>
            <p>
              <FormattedMessage
                id='wazuh.configurationAssessment.aboutFlyout.updatesDescription'
                defaultMessage='Each agent scans on a set interval, every 12 hours by default, and sends only the results that changed. A fixed check shows its new result after the next scan and the next send to the server, a few minutes later. Reloading the page shows the latest results. It does not start a scan. To scan sooner, restart the agent: it scans on start by default. See how to {link}.'
                values={{
                  link: (
                    <AboutFlyoutDocsLink
                      path={DOCS_PATHS.configurationAssessmentSettings}
                    >
                      {i18n.translate(
                        'wazuh.configurationAssessment.aboutFlyout.updatesLink',
                        { defaultMessage: 'change the scan interval' },
                      )}
                    </AboutFlyoutDocsLink>
                  ),
                }}
              />
            </p>
          </EuiText>
        ),
      },
      {
        title: i18n.translate(
          'wazuh.configurationAssessment.aboutFlyout.customChecksTitle',
          { defaultMessage: 'Add your own checks' },
        ),
        content: <CustomChecksGuide />,
      },
    ]}
    indices={[
      {
        id: 'dashboard',
        tab: TAB_VIEW_NAME_DASHBOARD,
        patterns: [WAZUH_SCA_PATTERN],
      },
      {
        id: 'inventory',
        tab: TAB_NAMES.inventory,
        patterns: [WAZUH_SCA_PATTERN],
      },
      {
        id: 'findings',
        tab: TAB_VIEW_NAME_EVENTS,
        patterns: [WAZUH_FINDINGS_PATTERN],
      },
    ]}
    howToStart={
      <p>
        {i18n.translate(
          'wazuh.configurationAssessment.aboutFlyout.howToStart',
          {
            defaultMessage:
              'Start with the Dashboard tab to see the results of the checks across your endpoints, then open the Inventory tab to review the failed checks. The tabs stay empty until an agent reports its first scan.',
          },
        )}
      </p>
    }
  />
);
