import React from 'react';
import { EuiSwitch, EuiToolTip } from '@elastic/eui';
import { i18n } from '@osd/i18n';
import {
  ServerEndpointFields,
  useRememberServerEndpoint,
} from './use-remember-server-endpoint';

/* Saves the address, the port and the path prefix as the endpoint the forms
are prefilled with, and forgets them when it is turned off. */
export const RememberServerEndpointSwitch = (fields: ServerEndpointFields) => {
  const { isRemembered, isDisabled, isOverridden, onToggle } =
    useRememberServerEndpoint(fields);

  const toggle = (
    <EuiSwitch
      disabled={isDisabled}
      label={i18n.translate('wazuh.common.rememberServerEndpoint.label', {
        defaultMessage: 'Remember address, port, and path prefix',
      })}
      checked={isRemembered}
      onChange={event => onToggle(event.target.checked)}
      data-test-subj='rememberServerEndpoint'
    />
  );

  return isOverridden ? (
    <EuiToolTip
      content={i18n.translate(
        'wazuh.common.rememberServerEndpoint.overriddenTooltip',
        {
          defaultMessage:
            'The server endpoint is set in the dashboard configuration file and cannot be changed here.',
        },
      )}
    >
      {toggle}
    </EuiToolTip>
  ) : (
    toggle
  );
};
