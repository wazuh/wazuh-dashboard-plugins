import React from 'react';
import { EuiSpacer } from '@elastic/eui';
import { i18n } from '@osd/i18n';
import { FormattedMessage } from '@osd/i18n/react';
import {
  IndexerPermissionsCallout,
  QueryInstructions,
} from '../components/indexer-permissions-callout';
import { UsersAndDataAccessLink } from '../components/users-and-data-access-link';
import {
  AgentPolicy,
  getAgentReadLimit,
  isAgentReadPolicy,
} from '../services/agent-read-limit';

const DenyInstructions = () => (
  <p>
    <FormattedMessage
      id='wazuh.security.indexerPermissions.denyPolicy'
      defaultMessage='A policy that denies agents only takes them away from the agents that other policies allow, so its limit has to be combined with theirs. To get the query, select all the roles of the user in the form of the {rolesMapping} tab.'
      values={{
        rolesMapping: (
          <strong>
            {i18n.translate(
              'wazuh.security.indexerPermissions.rolesMappingTab',
              { defaultMessage: 'Roles mapping' },
            )}
          </strong>
        ),
      }}
    />
  </p>
);

const SelectEffectInstructions = () => (
  <p>
    {i18n.translate('wazuh.security.indexerPermissions.selectEffect', {
      defaultMessage:
        'Select the effect of the policy to see how to limit that data too.',
    })}
  </p>
);

/** Warns when the policy of the form limits the agents that the user sees. */
export const PolicyIndexerPermissions = (policy: AgentPolicy) => {
  const isDeny = policy.effect === 'deny';
  const limit = getAgentReadLimit([policy]);

  if (isDeny ? !isAgentReadPolicy(policy) : !limit) {
    return null;
  }

  // Alone, a deny policy hides all the agents: its own query would not help to combine it.
  const query = policy.effect && !isDeny ? limit?.query : undefined;

  return (
    <>
      <EuiSpacer />
      <IndexerPermissionsCallout
        showGroupNote={Boolean(query && limit?.usesGroups)}
      >
        {isDeny && <DenyInstructions />}
        {!policy.effect && <SelectEffectInstructions />}
        {query && (
          <QueryInstructions
            query={query}
            intro={
              <FormattedMessage
                id='wazuh.security.indexerPermissions.allowPolicy'
                defaultMessage='To apply the limit of this policy to the data, create an indexer role in Indexer management > {usersAndDataAccess} with this document-level security query, and map it to the user:'
                values={{
                  usersAndDataAccess: <UsersAndDataAccessLink openInNewTab />,
                }}
              />
            }
          />
        )}
      </IndexerPermissionsCallout>
    </>
  );
};
