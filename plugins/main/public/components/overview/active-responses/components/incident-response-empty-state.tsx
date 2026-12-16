import React from 'react';
import { i18n } from '@osd/i18n';
import { DiscoverNoResults } from '../../../common/no-results/no-results';
import {
  CreateActiveResponseButton,
  useActiveResponsesRegistered,
} from './create-active-response-button';

interface IncidentResponseEmptyStateProps {
  /** Warns about a pinned agent that does not send the data. */
  showLegacyAgentNotice?: boolean;
}

/**
 * Empty state of the Incident Response tabs: the text of the module and, when the Active
 * Responses app is installed, a button to its create form.
 */
export const IncidentResponseEmptyState = ({
  showLegacyAgentNotice,
}: IncidentResponseEmptyStateProps) => {
  const activeResponsesRegistered = useActiveResponsesRegistered();

  return (
    <DiscoverNoResults
      showLegacyAgentNotice={showLegacyAgentNotice}
      actions={
        activeResponsesRegistered
          ? [
              <CreateActiveResponseButton
                key='createActiveResponse'
                label={i18n.translate(
                  'wazuh.incidentResponse.emptyState.createLink',
                  { defaultMessage: 'Create active response' },
                )}
                dataTestSubj='wzIncidentResponseEmptyStateCreateLink'
              />,
            ]
          : []
      }
    />
  );
};
