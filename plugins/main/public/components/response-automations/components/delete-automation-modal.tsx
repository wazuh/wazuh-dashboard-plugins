import React, { useState } from 'react';
import {
  EuiCallOut,
  EuiCheckbox,
  EuiConfirmModal,
  EuiSpacer,
  EuiText,
} from '@elastic/eui';
import { i18n } from '@osd/i18n';
import {
  deleteAutomation,
  getOwnResponses,
  getRequestErrorMessage,
} from '../services/automations-api';
import type { Automation } from '../types';

interface DeleteAutomationModalProps {
  automation: Automation;
  automations: Automation[];
  onClose: () => void;
  onDeleted: () => void;
}

export const DeleteAutomationModal = ({
  automation,
  automations,
  onClose,
  onDeleted,
}: DeleteAutomationModalProps) => {
  const ownResponses = getOwnResponses(automation, automations);
  const [withResponse, setWithResponse] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    setDeleting(true);
    setError(null);
    try {
      await deleteAutomation(
        automation.id,
        withResponse ? ownResponses.map(({ id }) => id) : [],
      );
      onDeleted();
    } catch (reason) {
      setError(getRequestErrorMessage(reason));
      setDeleting(false);
    }
  };

  return (
    <EuiConfirmModal
      title={i18n.translate('wazuh.responseAutomations.deleteModal.title', {
        defaultMessage: 'Delete {name}?',
        values: { name: automation.name },
      })}
      buttonColor='danger'
      isLoading={deleting}
      confirmButtonText={i18n.translate(
        'wazuh.responseAutomations.deleteModal.confirm',
        { defaultMessage: 'Delete' },
      )}
      cancelButtonText={i18n.translate(
        'wazuh.responseAutomations.deleteModal.cancel',
        { defaultMessage: 'Cancel' },
      )}
      onConfirm={confirm}
      onCancel={onClose}
      data-test-subj='responseAutomationsDeleteModal'
    >
      <EuiText size='s'>
        <p>
          {i18n.translate('wazuh.responseAutomations.deleteModal.text', {
            defaultMessage:
              'It stops running on new findings. Deleting it does not undo the actions that already ran. To pause it instead, turn it off.',
          })}
        </p>
      </EuiText>
      {ownResponses.length ? (
        <>
          <EuiSpacer size='m' />
          <EuiCheckbox
            id='responseAutomationsDeleteResponse'
            label={i18n.translate(
              'wazuh.responseAutomations.deleteModal.withResponse',
              {
                defaultMessage:
                  'Also delete the active response, which nothing else uses',
              },
            )}
            checked={withResponse}
            onChange={event => setWithResponse(event.target.checked)}
          />
        </>
      ) : null}
      {error ? (
        <>
          <EuiSpacer size='m' />
          <EuiCallOut size='s' color='danger' iconType='alert' title={error} />
        </>
      ) : null}
    </EuiConfirmModal>
  );
};
