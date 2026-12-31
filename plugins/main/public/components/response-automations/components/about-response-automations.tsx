import React from 'react';
import { i18n } from '@osd/i18n';
import {
  WAZUH_ACTIVE_RESPONSES_PATTERN,
  WAZUH_FINDINGS_PATTERN,
} from '../../../../common/constants';
import { DOCS_PATHS } from '../../../../common/services/docs-paths';
import { AboutFlyoutButton } from '../../common/flyouts/about-flyout-button';

export const AboutResponseAutomations = () => (
  <AboutFlyoutButton
    title={i18n.translate('wazuh.responseAutomations.aboutFlyout.title', {
      defaultMessage: 'About Response Automations',
    })}
    testSubj='ResponseAutomations'
    docsPath={DOCS_PATHS.incidentResponse}
    overview={
      <p>
        {i18n.translate('wazuh.responseAutomations.aboutFlyout.overview', {
          defaultMessage:
            'A response automation runs an action on your agents when a finding matches your conditions, such as blocking an IP address after repeated failed logins. You set up what starts it, what it runs and where, in one place.',
        })}
      </p>
    }
    terms={[
      {
        title: i18n.translate(
          'wazuh.responseAutomations.aboutFlyout.responseTerm',
          { defaultMessage: 'Active response' },
        ),
        description: i18n.translate(
          'wazuh.responseAutomations.aboutFlyout.responseDescription',
          {
            defaultMessage:
              'What runs and where: the executable, the agents, and whether it is undone. Several automations can share one. It is also listed in the Active Responses app.',
          },
        ),
      },
      {
        title: i18n.translate(
          'wazuh.responseAutomations.aboutFlyout.monitorTerm',
          { defaultMessage: 'Monitor' },
        ),
        description: i18n.translate(
          'wazuh.responseAutomations.aboutFlyout.monitorDescription',
          {
            defaultMessage:
              'What looks for the matching findings, at least once a minute, and starts the active response. It is also listed in the Alerting app.',
          },
        ),
      },
      {
        title: i18n.translate(
          'wazuh.responseAutomations.aboutFlyout.executableTerm',
          { defaultMessage: 'Executable' },
        ),
        description: i18n.translate(
          'wazuh.responseAutomations.aboutFlyout.executableDescription',
          {
            defaultMessage:
              'The script that the agent runs. The agent includes block-ip and disable-account. Copy any other one to the agents before you use it.',
          },
        ),
      },
    ]}
    extraSections={[
      {
        title: i18n.translate(
          'wazuh.responseAutomations.aboutFlyout.timingTitle',
          { defaultMessage: 'How long it takes' },
        ),
        content: (
          <p>
            {i18n.translate('wazuh.responseAutomations.aboutFlyout.timing', {
              defaultMessage:
                'The findings are checked at least once a minute, and the server sends the action to the agent within about another minute. The agent has to be connected. A new automation starts with the findings that arrive after its first check. One that you turn on again also runs on those that arrived while it was off.',
            })}
          </p>
        ),
      },
    ]}
    indices={[
      {
        id: 'conditions',
        tab: i18n.translate(
          'wazuh.responseAutomations.aboutFlyout.conditions',
          {
            defaultMessage: 'Conditions',
          },
        ),
        patterns: [WAZUH_FINDINGS_PATTERN],
      },
      {
        id: 'runs',
        tab: i18n.translate('wazuh.responseAutomations.aboutFlyout.runs', {
          defaultMessage: 'Runs',
        }),
        patterns: [WAZUH_ACTIVE_RESPONSES_PATTERN],
      },
    ]}
    howToStart={
      <p>
        {i18n.translate('wazuh.responseAutomations.aboutFlyout.howToStart', {
          defaultMessage:
            'Create an automation from one of the common responses and check the past findings that match it. If you are not sure, create it turned off, or run it on one agent first.',
        })}
      </p>
    }
  />
);
