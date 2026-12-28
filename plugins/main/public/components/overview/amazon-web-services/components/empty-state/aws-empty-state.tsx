import React from 'react';
import { i18n } from '@osd/i18n';
import {
  ModuleEmptyState,
  ModuleEmptyStateList,
} from '../../../../common/no-results/module-empty-state';
import { DiscoverNoResults } from '../../../../common/no-results/no-results';
import {
  RulesetManagementLink,
  useRulesetManagementApplication,
} from '../../../../common/ruleset-management/ruleset-management-link';
import { useIntegration } from '../../../../common/ruleset-management/use-integration';

/** Title, in Ruleset management, of the integration that processes the AWS events. */
const AWS_INTEGRATION_TITLE = 'aws';

/**
 * Empty state of the Amazon Web Services tabs. When the integration is disabled, no change of the
 * search can bring findings, so it tells to enable it instead of the usual hint. In any other
 * case, including a state that can't be read, it is the default no results prompt of the module.
 */
export const AwsEmptyState = () => {
  const integration = useIntegration(AWS_INTEGRATION_TITLE);
  const rulesetManagement = useRulesetManagementApplication();

  if (!integration || integration.enabled) {
    return <DiscoverNoResults />;
  }

  return (
    <ModuleEmptyState
      testSubj='AmazonWebServices'
      iconType='alert'
      /* The integration is the same for all the agents: unpinning one changes nothing. */
      allowUnpinAgent={false}
      title={i18n.translate(
        'wazuh.amazonWebServices.emptyState.integrationDisabledTitle',
        { defaultMessage: 'The aws integration is disabled' },
      )}
      hint={i18n.translate(
        'wazuh.amazonWebServices.emptyState.integrationDisabledHint',
        {
          defaultMessage:
            'AWS events are discarded until you enable it, and their logs are not collected again.',
        },
      )}
      actions={
        rulesetManagement
          ? [
              <RulesetManagementLink
                key='integration'
                application={rulesetManagement}
                integration={integration}
                data-test-subj='wzAmazonWebServicesEmptyStateIntegration'
              >
                {i18n.translate(
                  'wazuh.amazonWebServices.emptyState.openIntegration',
                  { defaultMessage: 'Open the aws integration' },
                )}
              </RulesetManagementLink>,
            ]
          : []
      }
    >
      <p>
        {i18n.translate('wazuh.amazonWebServices.emptyState.stepsIntro', {
          defaultMessage: 'To start monitoring:',
        })}
      </p>
      <ModuleEmptyStateList
        ordered
        items={[
          i18n.translate('wazuh.amazonWebServices.emptyState.enableStep', {
            defaultMessage:
              'Open the aws integration in Ruleset management > Overview and select Actions > Enable.',
          }),
          i18n.translate('wazuh.amazonWebServices.emptyState.configureStep', {
            defaultMessage:
              'Configure the module with the services to monitor and credentials that can read them.',
          }),
        ]}
      />
    </ModuleEmptyState>
  );
};
