import React from 'react';
import { EuiCallOut, EuiCodeBlock, EuiSpacer } from '@elastic/eui';
import { i18n } from '@osd/i18n';
import { FormattedMessage } from '@osd/i18n/react';
import { DOCS_PATHS } from '../../../../common/services/docs-paths';
import { AboutFlyoutDocsLink } from '../../common/flyouts/about-flyout-button';
import {
  WAZUH_ACTIVE_RESPONSES_PATTERN,
  WAZUH_AGENT_CONFIG_PATTERN,
  WAZUH_AGENT_STATS_PATTERN,
  WAZUH_METRICS_AGENTS_PATTERN,
} from '../../../../common/constants';
import {
  AgentReadScope,
  getAgentReadScopeQuery,
} from '../services/agent-read-scope';
import { UsersAndDataAccessLink } from './users-and-data-access-link';

const AGENT_DATA_INDICES = [
  'wazuh-events-*',
  'wazuh-findings-*',
  'wazuh-states-*',
  WAZUH_ACTIVE_RESPONSES_PATTERN,
  WAZUH_METRICS_AGENTS_PATTERN,
  WAZUH_AGENT_STATS_PATTERN,
  WAZUH_AGENT_CONFIG_PATTERN,
];
const DLS_QUERY_EXAMPLE = '{"terms":{"wazuh.agent.groups":["<group>"]}}';
const DLS_AGENT_ID_QUERY_EXAMPLE = '{"term":{"wazuh.agent.id":"<agent id>"}}';

const getTitle = () =>
  i18n.translate('wazuh.security.aboutFlyout.indexerWarning.title', {
    defaultMessage: 'Agent restrictions also need indexer permissions',
  });

const Query = ({ children }: { children: string }) => (
  <>
    <EuiCodeBlock language='json' paddingSize='s' isCopyable>
      {children}
    </EuiCodeBlock>
    <EuiSpacer size='s' />
  </>
);

const AgentDataIndices = () => (
  <ul>
    {AGENT_DATA_INDICES.map(index => (
      <li key={index}>
        <code>{index}</code>
      </li>
    ))}
  </ul>
);

const GenericInstructions = () => (
  <>
    <p>
      <FormattedMessage
        id='wazuh.security.aboutFlyout.indexerWarning.dlsRequired'
        defaultMessage='To limit a user to an agent or a group of agents, also create an indexer role with document-level security on {field} in the indices with agent data, and map it to the user:'
        values={{ field: <code>wazuh.agent.groups</code> }}
      />
    </p>
    <AgentDataIndices />
    <Query>{DLS_QUERY_EXAMPLE}</Query>
    <p>
      {i18n.translate(
        'wazuh.security.aboutFlyout.indexerWarning.agentIdExample',
        {
          defaultMessage:
            'To limit a user to a single agent, use its ID instead:',
        },
      )}
    </p>
    <Query>{DLS_AGENT_ID_QUERY_EXAMPLE}</Query>
  </>
);

const ScopeInstructions = ({ scope }: { scope: AgentReadScope }) => (
  <>
    <p>
      <FormattedMessage
        id='wazuh.security.indexerPermissions.scopeQuery'
        defaultMessage='To apply the limit of this policy to the data, create an indexer role in Indexer management > {usersAndDataAccess} with this document-level security query, and map it to the user:'
        values={{ usersAndDataAccess: <UsersAndDataAccessLink openInNewTab /> }}
      />
    </p>
    <Query>{getAgentReadScopeQuery(scope)}</Query>
    <p>
      {i18n.translate('wazuh.security.indexerPermissions.scopeIndices', {
        defaultMessage: 'Use the query in all the indices with agent data:',
      })}
    </p>
    <AgentDataIndices />
  </>
);

/**
 * Warns that limiting the agents in the API doesn't limit the data in the indexer, and explains how
 * to limit it. With `scope`, it gives the query for those agents instead of the generic examples.
 */
export const IndexerPermissionsCallout = ({
  scope,
}: {
  scope?: AgentReadScope;
}) => (
  <EuiCallOut
    color='warning'
    iconType='alert'
    data-test-subj='wzIndexerPermissionsCallout'
    title={getTitle()}
  >
    <p>
      <FormattedMessage
        id='wazuh.security.aboutFlyout.indexerWarning.apiScope'
        defaultMessage='Policies on {group} or {id} only limit what the Wazuh API returns, such as the endpoints list. They do not filter the data stored in the indexer.'
        values={{
          group: <code>agent:group</code>,
          id: <code>agent:id</code>,
        }}
      />
    </p>
    {scope ? <ScopeInstructions scope={scope} /> : <GenericInstructions />}
    {(!scope || scope.groups.length > 0) && (
      <p>
        <FormattedMessage
          id='wazuh.security.aboutFlyout.indexerWarning.indexTime'
          defaultMessage='The group is stored in each document when it is indexed. A change in the group membership of an agent updates the documents in {states}, but in the other indices it only applies to the data indexed afterwards.'
          values={{ states: <code>wazuh-states-*</code> }}
        />
      </p>
    )}
    <p>
      <FormattedMessage
        id='wazuh.security.aboutFlyout.indexerWarning.docs'
        defaultMessage='Roles and role mappings of the indexer are described in the {link}.'
        values={{
          link: (
            <AboutFlyoutDocsLink path={DOCS_PATHS.indexerSecurityRoles}>
              {i18n.translate(
                'wazuh.security.aboutFlyout.indexerWarning.docsLink',
                { defaultMessage: 'documentation' },
              )}
            </AboutFlyoutDocsLink>
          ),
        }}
      />
    </p>
  </EuiCallOut>
);

/** Short version for the role mapping forms, where the limit comes from the selected roles. */
export const RolesIndexerPermissionsCallout = () => (
  <EuiCallOut
    color='warning'
    iconType='alert'
    data-test-subj='wzRolesIndexerPermissionsCallout'
    title={getTitle()}
  >
    <p>
      <FormattedMessage
        id='wazuh.security.indexerPermissions.rolesScope'
        defaultMessage='The selected roles limit the agents that the user sees, but not the findings, events and states of the other agents. To limit that data too, map the user to an indexer role with document-level security in Indexer management > {usersAndDataAccess}. To copy the query, open the policy of the role in the {policies} tab.'
        values={{
          usersAndDataAccess: <UsersAndDataAccessLink openInNewTab />,
          policies: (
            <strong>
              {i18n.translate('wazuh.security.indexerPermissions.policiesTab', {
                defaultMessage: 'Policies',
              })}
            </strong>
          ),
        }}
      />
    </p>
  </EuiCallOut>
);
