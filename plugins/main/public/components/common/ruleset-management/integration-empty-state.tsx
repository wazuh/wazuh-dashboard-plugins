import React from 'react';
import { i18n } from '@osd/i18n';
import { DiscoverNoResults } from '../no-results/no-results';
import { CloudIntegration } from './cloud-integrations';
import {
  RulesetManagementLink,
  useRulesetManagementApplication,
} from './ruleset-management-link';
import { useIntegration } from './use-integration';

/**
 * State of the integration of a module and, when it is disabled, the notes and the link its empty
 * state shows. They are only notes because a custom integration can process the same events, and its
 * findings show in the module too if its name matches.
 */
export const useIntegrationNotes = ({
  integration: title,
  service,
  titlePrefix,
}: CloudIntegration) => {
  const integration = useIntegration(title, titlePrefix);
  const rulesetManagement = useRulesetManagementApplication();

  if (!integration || integration.enabled) {
    return { integration };
  }

  return {
    integration,
    notes: [
      i18n.translate('wazuh.cloudSecurity.integrationEmptyState.disabled', {
        defaultMessage:
          'The {integration} integration is disabled, so {service} events are discarded unless another integration processes them.',
        values: { integration: title, service },
      }),
      i18n.translate(
        'wazuh.cloudSecurity.integrationEmptyState.otherIntegrations',
        {
          defaultMessage:
            'Findings from integrations with other names appear in Threat Hunting.',
        },
      ),
    ],
    actions: rulesetManagement
      ? [
          <RulesetManagementLink
            key='integration'
            application={rulesetManagement}
            integration={integration}
            data-test-subj='wzIntegrationEmptyStateLink'
          >
            {i18n.translate(
              'wazuh.cloudSecurity.integrationEmptyState.openIntegration',
              {
                defaultMessage: 'Open the {integration} integration',
                values: { integration: title },
              },
            )}
          </RulesetManagementLink>,
        ]
      : [],
  };
};

/**
 * Empty state of the tabs of a cloud module: the default no results prompt, with the notes about its
 * integration when it is disabled.
 */
export const IntegrationEmptyState = (cloudIntegration: CloudIntegration) => {
  const { integration, notes, actions } = useIntegrationNotes(cloudIntegration);

  if (!integration) {
    return (
      <DiscoverNoResults
        reasons={[
          i18n.translate(
            'wazuh.cloudSecurity.integrationEmptyState.unknownState',
            {
              defaultMessage:
                'Findings appear after the {integration} integration is enabled, the module is configured with the credentials of the service and its first collection runs.',
              values: { integration: cloudIntegration.integration },
            },
          ),
        ]}
      />
    );
  }

  return <DiscoverNoResults reasons={notes} actions={actions} />;
};
