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
 * Empty state of the tabs of a cloud module: the default no results prompt. When the integration of
 * the module is disabled, it adds a note about it and links it. It is only a note because a custom
 * integration can process the same events, and its findings show here too if its name matches.
 */
export const IntegrationEmptyState = ({
  integration: title,
  service,
  titlePrefix,
}: CloudIntegration) => {
  const integration = useIntegration(title, titlePrefix);
  const rulesetManagement = useRulesetManagementApplication();

  if (!integration) {
    return (
      <DiscoverNoResults
        reasons={[
          i18n.translate(
            'wazuh.cloudSecurity.integrationEmptyState.unknownState',
            {
              defaultMessage:
                'Findings appear after the {integration} integration is enabled, the module is configured with the credentials of the service and its first collection runs.',
              values: { integration: title },
            },
          ),
        ]}
      />
    );
  }

  if (integration.enabled) {
    return <DiscoverNoResults />;
  }

  return (
    <DiscoverNoResults
      reasons={[
        i18n.translate('wazuh.cloudSecurity.integrationEmptyState.disabled', {
          defaultMessage:
            'The {integration} integration is disabled, so {service} events are discarded unless another integration processes them.',
          values: { integration: title, service },
        }),
        titlePrefix
          ? i18n.translate(
              'wazuh.cloudSecurity.integrationEmptyState.shownPrefix',
              {
                defaultMessage:
                  'This page only shows findings from integrations whose names start with {titlePrefix}. Findings from other integrations appear in Threat Hunting.',
                values: { titlePrefix },
              },
            )
          : i18n.translate(
              'wazuh.cloudSecurity.integrationEmptyState.shownName',
              {
                defaultMessage:
                  'This page only shows findings from integrations named {integration}. Findings from other integrations appear in Threat Hunting.',
                values: { integration: title },
              },
            ),
      ]}
      actions={
        rulesetManagement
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
          : []
      }
    />
  );
};
