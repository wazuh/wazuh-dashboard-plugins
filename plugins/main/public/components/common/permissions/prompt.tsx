/*
 * Wazuh app - Prompt component with the user required permissions and/or roles
 * Copyright (C) 2015-2022 Wazuh, Inc.
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * Find more information about this on the LICENSE file.
 */

import React, { Fragment } from 'react';
import { EuiEmptyPrompt, EuiSpacer } from '@elastic/eui';
import { i18n } from '@osd/i18n';
import { TUserPermissions, TUserIsAdministrator } from '../permissions/element';
import { WzPermissionsFormatted } from './format';
import { withErrorBoundary } from '../hocs/error-boundary/with-error-boundary';

interface IEmptyPromptNoPermissions {
  permissions?: TUserPermissions;
  administrator?: TUserIsAdministrator;
  actions?: React.ReactNode;
}
export const WzEmptyPromptNoPermissions = withErrorBoundary(
  ({ permissions, administrator, actions }: IEmptyPromptNoPermissions) => {
    return (
      <EuiEmptyPrompt
        iconType='securityApp'
        title={
          <h2>
            {i18n.translate('wazuh.common.permissionsPrompt.title', {
              defaultMessage: 'You have no permissions',
            })}
          </h2>
        }
        body={
          <Fragment>
            <p>
              {i18n.translate('wazuh.common.permissionsPrompt.noRoleHint', {
                defaultMessage:
                  'Your account may have no Wazuh role: an administrator assigns it in Server management > API access control > Roles mapping.',
              })}
            </p>
            {permissions && (
              <div>
                {i18n.translate(
                  'wazuh.common.permissionsPrompt.requiredPermissions',
                  {
                    defaultMessage:
                      'This section requires the {count, plural, =0 {permission} one {permission} other {permissions}}:',
                    values: { count: permissions.length },
                  },
                )}
                {WzPermissionsFormatted(permissions)}
              </div>
            )}
            {permissions && administrator && <EuiSpacer />}
            {administrator && (
              <div>
                {i18n.translate(
                  'wazuh.common.permissionsPrompt.requiredAdministrator',
                  {
                    defaultMessage:
                      'This section requires administrator privilegies:',
                  },
                )}{' '}
                <strong key={`empty-prompt-no-roles-administrator`}>
                  {administrator}
                </strong>
              </div>
            )}
          </Fragment>
        }
        actions={actions}
      />
    );
  },
);
