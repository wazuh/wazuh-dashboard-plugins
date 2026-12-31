import React from 'react';
import { EuiCode, EuiLink, EuiText } from '@elastic/eui';
import { i18n } from '@osd/i18n';
import { FormattedMessage } from '@osd/i18n/react';
import { DOCS_PATHS } from '../../../../../../common/services/docs-paths';
import { webDocumentationLink } from '../../../../../../common/services/web_documentation';

/** Folder of the manager that has a folder with the files of each group. */
const GROUPS_FOLDER = '/etc/wazuh-manager/shared';

/** How to add files to a group. The server API can't write them, except `agent.conf`. */
export const GroupFilesHelp = ({ groupName }: { groupName: string }) => (
  <EuiText size='s' color='subdued' data-test-subj='wzGroupFilesHelp'>
    <p>
      <FormattedMessage
        id='wazuh.endpointGroups.filesTable.addFilesHelp'
        defaultMessage='To add other files, such as Configuration Assessment policies with your own checks, copy them to {folder} on the manager (the master node in a cluster). Then enable the policies in {agentConf}. See how to {link}.'
        values={{
          folder: <EuiCode>{`${GROUPS_FOLDER}/${groupName}`}</EuiCode>,
          agentConf: <EuiCode>agent.conf</EuiCode>,
          link: (
            <EuiLink
              href={webDocumentationLink(
                DOCS_PATHS.configurationAssessmentGroupPolicies,
              )}
              target='_blank'
              rel='noopener noreferrer'
              external
            >
              {i18n.translate('wazuh.endpointGroups.filesTable.addPolicyLink', {
                defaultMessage: 'add a policy to a group',
              })}
            </EuiLink>
          ),
        }}
      />
    </p>
  </EuiText>
);
