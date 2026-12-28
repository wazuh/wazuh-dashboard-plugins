import React from 'react';
import { i18n } from '@osd/i18n';
import {
  ModuleEmptyState,
  ModuleEmptyStateList,
} from '../no-results/module-empty-state';
import { DiscoverNoResults } from '../no-results/no-results';
import { CloudIntegration } from './cloud-integrations';
import {
  RulesetManagementLink,
  useRulesetManagementApplication,
} from './ruleset-management-link';
import { useIntegration } from './use-integration';

/**
 * Empty state of the tabs of a cloud module. When its integration is disabled, no new finding
 * can arrive, so it tells to enable it before the usual hint, which still applies to the findings
 * received earlier. Otherwise it is the default no results prompt of the module, which mentions the
 * integration only when its state is not known.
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
        reason={i18n.translate(
          'wazuh.cloudSecurity.integrationEmptyState.unknownState',
          {
            defaultMessage:
              'Findings appear after the {integration} integration is enabled, the module is configured with the credentials of the service and its first collection runs.',
            values: { integration: title },
          },
        )}
      />
    );
  }

  if (integration.enabled) {
    return <DiscoverNoResults />;
  }

  return (
    <ModuleEmptyState
      testSubj='Integration'
      iconType='alert'
      title={i18n.translate('wazuh.cloudSecurity.integrationEmptyState.title', {
        defaultMessage: 'The {integration} integration is disabled',
        values: { integration: title },
      })}
      hint={i18n.translate('wazuh.cloudSecurity.integrationEmptyState.hint', {
        defaultMessage:
          "{service} events are discarded while it is disabled, and enabling it later doesn't recover them.",
        values: { service },
      })}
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
    >
      <p>
        {i18n.translate(
          'wazuh.cloudSecurity.integrationEmptyState.stepsIntro',
          { defaultMessage: 'To start monitoring:' },
        )}
      </p>
      <ModuleEmptyStateList
        ordered
        items={[
          i18n.translate(
            'wazuh.cloudSecurity.integrationEmptyState.enableStep',
            {
              defaultMessage:
                'Open the {integration} integration in Ruleset management > Overview and select Actions > Enable.',
              values: { integration: title },
            },
          ),
          i18n.translate(
            'wazuh.cloudSecurity.integrationEmptyState.configureStep',
            {
              defaultMessage:
                'Configure the {service} module with the credentials of the service.',
              values: { service },
            },
          ),
        ]}
      />
      <p>
        {i18n.translate(
          'wazuh.cloudSecurity.integrationEmptyState.earlierFindings',
          {
            defaultMessage:
              'To see findings received before it was disabled, try changing the search or time range.',
          },
        )}
      </p>
    </ModuleEmptyState>
  );
};
