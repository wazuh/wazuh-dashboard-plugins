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

/** Query that applies the limit described in `intro`, with the indices where it is needed. */
export const QueryInstructions = ({
  intro,
  query,
}: {
  intro: React.ReactNode;
  query: string;
}) => (
  <>
    <p>{intro}</p>
    <Query>{query}</Query>
    <p>
      {i18n.translate('wazuh.security.indexerPermissions.queryIndices', {
        defaultMessage: 'Use the query in all the indices with agent data:',
      })}
    </p>
    <AgentDataIndices />
  </>
);

/**
 * Warns that limiting the agents in the API doesn't limit the data in the indexer, and explains how
 * to limit it. The forms replace the generic examples with the instructions for their limit, and
 * use `showGroupNote` to omit the note about groups when their query doesn't use them.
 */
export const IndexerPermissionsCallout = ({
  children = <GenericInstructions />,
  showGroupNote = true,
}: {
  children?: React.ReactNode;
  showGroupNote?: boolean;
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
    {children}
    <p>
      <FormattedMessage
        id='wazuh.security.indexerPermissions.singleRole'
        defaultMessage='{lead} The indexer adds up what each role of the user shows, so with one role for each limit the user can see data that another role hides.'
        values={{
          lead: (
            <strong>
              {i18n.translate(
                'wazuh.security.indexerPermissions.singleRoleLead',
                {
                  defaultMessage:
                    'Put all the limits of a user in the query of a single indexer role.',
                },
              )}
            </strong>
          ),
        }}
      />
    </p>
    {showGroupNote && (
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
