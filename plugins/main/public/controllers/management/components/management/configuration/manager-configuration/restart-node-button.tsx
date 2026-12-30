import React, { useState } from 'react';
import { useDispatch } from 'react-redux';
import { i18n } from '@osd/i18n';
import { EuiConfirmModal, EuiOverlayMask } from '@elastic/eui';
import { UI_LOGGER_LEVELS } from '../../../../../../../common/constants';
import { WzButtonPermissions } from '../../../../../../components/common/permissions/button';
import { getToasts } from '../../../../../../kibana-services';
import { getErrorOrchestrator } from '../../../../../../react-services/common-services';
import {
  UI_ERROR_SEVERITIES,
  type UILogLevel,
} from '../../../../../../react-services/error-orchestrator/types';
import { updateWazuhNotReadyYet } from '../../../../../../redux/actions/appStateActions';
import { restartNodeSelected } from '../utils/wz-fetch';

interface RestartNodeButtonProps {
  node: string;
  onRestarted: () => void;
}

export const RestartNodeButton = ({
  node,
  onRestarted,
}: RestartNodeButtonProps) => {
  const dispatch = useDispatch();
  const [isConfirming, setIsConfirming] = useState(false);
  const [isRestarting, setIsRestarting] = useState(false);

  const notifyNotReady = (notice: string) =>
    dispatch(updateWazuhNotReadyYet(notice));

  const restart = async () => {
    setIsConfirming(false);
    setIsRestarting(true);
    try {
      await restartNodeSelected(node, notifyNotReady);
      getToasts().addSuccess(
        i18n.translate('wazuh.configuration.restartNode.restartedToast', {
          defaultMessage: '{node} was restarted',
          values: { node },
        }),
      );
      onRestarted();
    } catch (error) {
      getErrorOrchestrator().handleError({
        context: `${RestartNodeButton.name}.restart`,
        level: UI_LOGGER_LEVELS.ERROR as UILogLevel,
        severity: UI_ERROR_SEVERITIES.BUSINESS,
        error: {
          error,
          message: (error as Error).message || String(error),
          title: i18n.translate('wazuh.configuration.restartNode.errorTitle', {
            defaultMessage: 'Error restarting {node}',
            values: { node },
          }),
        },
      });
    } finally {
      notifyNotReady('');
      setIsRestarting(false);
    }
  };

  return (
    <>
      <WzButtonPermissions
        buttonType='empty'
        permissions={[
          { action: 'cluster:restart', resource: `node:id:${node}` },
        ]}
        iconType='refresh'
        isLoading={isRestarting}
        isDisabled={isRestarting}
        onClick={() => setIsConfirming(true)}
      >
        {isRestarting
          ? i18n.translate('wazuh.configuration.restartNode.restarting', {
              defaultMessage: 'Restarting {node}',
              values: { node },
            })
          : i18n.translate('wazuh.configuration.restartNode.restart', {
              defaultMessage: 'Restart {node}',
              values: { node },
            })}
      </WzButtonPermissions>
      {isConfirming && (
        <EuiOverlayMask>
          <EuiConfirmModal
            title={i18n.translate('wazuh.configuration.restartNode.title', {
              defaultMessage: '{node} will be restarted',
              values: { node },
            })}
            onCancel={() => setIsConfirming(false)}
            onConfirm={restart}
            cancelButtonText={i18n.translate(
              'wazuh.configuration.restartNode.cancel',
              { defaultMessage: 'Cancel' },
            )}
            confirmButtonText={i18n.translate(
              'wazuh.configuration.restartNode.confirm',
              { defaultMessage: 'Restart' },
            )}
            defaultFocusedButton='cancel'
          />
        </EuiOverlayMask>
      )}
    </>
  );
};
