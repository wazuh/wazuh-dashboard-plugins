import React from 'react';
import { i18n } from '@osd/i18n';
import { EuiConfirmModal, EuiOverlayMask } from '@elastic/eui';

interface DiscardChangesModalProps {
  node: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export const DiscardChangesModal = ({
  node,
  onCancel,
  onConfirm,
}: DiscardChangesModalProps) => (
  <EuiOverlayMask>
    <EuiConfirmModal
      title={i18n.translate('wazuh.configuration.discardChanges.title', {
        defaultMessage: 'Discard the unsaved changes?',
      })}
      onCancel={onCancel}
      onConfirm={onConfirm}
      cancelButtonText={i18n.translate(
        'wazuh.configuration.discardChanges.cancel',
        { defaultMessage: 'Keep editing' },
      )}
      confirmButtonText={i18n.translate(
        'wazuh.configuration.discardChanges.confirm',
        { defaultMessage: 'Discard changes' },
      )}
      buttonColor='danger'
      defaultFocusedButton='cancel'
    >
      <p>
        {i18n.translate('wazuh.configuration.discardChanges.body', {
          defaultMessage:
            'The configuration of {node} goes back to the last saved one.',
          values: { node },
        })}
      </p>
    </EuiConfirmModal>
  </EuiOverlayMask>
);
