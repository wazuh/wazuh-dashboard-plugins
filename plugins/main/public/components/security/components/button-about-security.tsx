import React from 'react';
import { i18n } from '@osd/i18n';
import { FormattedMessage } from '@osd/i18n/react';
import { DOCS_PATHS } from '../../../../common/services/docs-paths';
import { AboutFlyoutButton } from '../../common/flyouts/about-flyout-button';
import { IndexerPermissionsCallout } from './indexer-permissions-callout';

export const ButtonAboutSecurity = () => (
  <AboutFlyoutButton
    title={i18n.translate('wazuh.security.aboutFlyout.title', {
      defaultMessage: 'About API access control',
    })}
    testSubj='Security'
    docsPath={DOCS_PATHS.apiRbac}
    overview={
      <p>
        {i18n.translate('wazuh.security.aboutFlyout.overview', {
          defaultMessage:
            'This section manages the access control of the Wazuh API. Users get roles, and roles group the policies and rules that allow or deny actions on resources.',
        })}
      </p>
    }
    terms={[
      {
        title: i18n.translate('wazuh.security.aboutFlyout.usersTerm', {
          defaultMessage: 'Users',
        }),
        description: i18n.translate(
          'wazuh.security.aboutFlyout.usersDescription',
          {
            defaultMessage:
              'Wazuh API users. The dashboard connects as the API user set in the host configuration. With run as, the roles come from Roles mapping instead.',
          },
        ),
      },
      {
        title: i18n.translate('wazuh.security.aboutFlyout.rolesTerm', {
          defaultMessage: 'Roles',
        }),
        description: i18n.translate(
          'wazuh.security.aboutFlyout.rolesDescription',
          {
            defaultMessage:
              'Sets of policies and security rules assigned to users.',
          },
        ),
      },
      {
        title: i18n.translate('wazuh.security.aboutFlyout.policiesTerm', {
          defaultMessage: 'Policies',
        }),
        description: (
          <FormattedMessage
            id='wazuh.security.aboutFlyout.policiesDescription'
            defaultMessage='Allow or deny actions on resources, for example {action} on {resource}.'
            values={{
              action: <code>agent:read</code>,
              resource: <code>agent:group:&lt;group&gt;</code>,
            }}
          />
        ),
      },
      {
        title: i18n.translate('wazuh.security.aboutFlyout.roleMappingTerm', {
          defaultMessage: 'Roles mapping',
        }),
        description: i18n.translate(
          'wazuh.security.aboutFlyout.roleMappingDescription',
          {
            defaultMessage:
              'Security rules that assign roles to the users that authenticate, including users from an external provider.',
          },
        ),
      },
    ]}
    extraSections={[
      {
        title: i18n.translate('wazuh.security.aboutFlyout.indexerTitle', {
          defaultMessage: 'Indexer permissions',
        }),
        content: <IndexerPermissionsCallout />,
      },
    ]}
    howToStart={
      <p>
        {i18n.translate('wazuh.security.aboutFlyout.howToStart', {
          defaultMessage:
            'Create the policies you need, group them in a role and assign the role to a user. To assign roles to users that authenticate with an external provider, use Roles mapping.',
        })}
      </p>
    }
  />
);
