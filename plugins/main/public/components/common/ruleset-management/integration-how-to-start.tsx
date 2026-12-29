import React from 'react';
import { i18n } from '@osd/i18n';
import { CloudIntegration } from './cloud-integrations';

/** Step of the About flyout of a cloud module about its integration, before configuring it. */
export const IntegrationHowToStart = ({
  integration,
  service,
}: CloudIntegration) => (
  <p>
    {i18n.translate('wazuh.cloudSecurity.aboutFlyout.enableIntegration', {
      defaultMessage:
        'Before you configure the module, enable the {integration} integration in Ruleset management > Overview, unless another integration already processes your {service} events.',
      values: { integration, service },
    })}
  </p>
);
