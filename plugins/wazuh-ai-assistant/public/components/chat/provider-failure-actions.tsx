import React, { useState } from 'react';
import {
  EuiButton,
  EuiButtonEmpty,
  EuiFlexGroup,
  EuiFlexItem,
  EuiSpacer,
  EuiText,
} from '@elastic/eui';
import { i18n } from '@osd/i18n';
import { AssistantMarkdown } from './message-bubble';
import { editProviderLabel } from './provider-failure';

interface ProviderFailureActionsProps {
  /** The provider's own error text, shown under "Show details". */
  reason: string;
  detailsId: string;
  /** Omitted when the provider settings can't fix it or can't be edited. */
  onEditProvider?: () => void;
}

/** "Edit provider" and "Show details" of the error callout for an explained failure. */
export const ProviderFailureActions: React.FC<ProviderFailureActionsProps> = ({
  reason,
  detailsId,
  onEditProvider,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <EuiSpacer size='s' />
      <EuiFlexGroup gutterSize='s' alignItems='center' responsive={false} wrap>
        {onEditProvider && (
          <EuiFlexItem grow={false}>
            <EuiButton
              size='s'
              color='danger'
              iconType='gear'
              onClick={onEditProvider}
              data-test-subj='wzErrorCalloutEditProvider'
            >
              {editProviderLabel()}
            </EuiButton>
          </EuiFlexItem>
        )}
        <EuiFlexItem grow={false}>
          <EuiButtonEmpty
            size='s'
            iconType={isOpen ? 'arrowUp' : 'arrowDown'}
            onClick={() => setIsOpen(current => !current)}
            aria-expanded={isOpen}
            aria-controls={detailsId}
            data-test-subj='wzErrorCalloutDetailsToggle'
          >
            {isOpen
              ? i18n.translate(
                  'wazuhAiAssistant.chat.providerFailure.hideDetailsButton',
                  {
                    defaultMessage: 'Hide details',
                  },
                )
              : i18n.translate(
                  'wazuhAiAssistant.chat.providerFailure.showDetailsButton',
                  {
                    defaultMessage: 'Show details',
                  },
                )}
          </EuiButtonEmpty>
        </EuiFlexItem>
      </EuiFlexGroup>
      {isOpen && (
        <div id={detailsId}>
          <EuiSpacer size='s' />
          <EuiText size='xs' color='subdued'>
            <AssistantMarkdown variant='error'>{reason}</AssistantMarkdown>
          </EuiText>
        </div>
      )}
    </>
  );
};
