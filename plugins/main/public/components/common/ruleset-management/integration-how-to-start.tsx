import React from 'react';
import { i18n } from '@osd/i18n';
import { CloudIntegration } from './cloud-integrations';

/** Step of the About flyout of a cloud module that asks to enable its integration first. */
export const IntegrationHowToStart = ({
  integration,
  service,
}: CloudIntegration) => (
  <p>
    {i18n.translate('wazuh.cloudSecurity.aboutFlyout.enableIntegration', {
      defaultMessage:
        "Enable the {integration} integration in Ruleset management > Overview before you configure the module. {service} events are discarded while it is disabled, and enabling it later doesn't recover them.",
      values: { integration, service },
    })}
  </p>
);
