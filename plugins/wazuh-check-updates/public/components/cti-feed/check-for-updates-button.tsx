import React, { useState } from 'react';
import { i18n } from '@osd/i18n';
import { EuiButton, EuiToolTip } from '@elastic/eui';
import { getCore } from '../../plugin-services';
import { requestCtiContentUpdate } from '../../services/cti-feed';
import { withHttpErrorBodyMessage } from '../../../common/http-error';
import { CTI_CONTENT_UPDATE_PRIVILEGE } from '../../../common/constants';

export interface CheckForUpdatesButtonProps {
  /** Runs after a successful request; the button waits for it to settle. */
  onRequested: () => void | Promise<void>;
  /** Filled only where checking is the main action, not a secondary one. */
  fill?: boolean;
  dataTestSubj?: string;
  /**
   * A feed is syncing (a check, or the content update a registration or plan change
   * starts): the indexer would reject another check, so the button waits for it.
   */
  updateInProgress?: boolean;
  /**
   * An update is known to be running: the check was accepted, or the indexer answered
   * that one was already in progress. The page then treats it as in progress before
   * any feed shows it syncing.
   */
  onUpdateRunning?: () => void;
}

function hasHttpStatus(error: unknown, status: number): boolean {
  const { response, body } = (error ?? {}) as {
    response?: { status?: number };
    body?: { statusCode?: number };
  };
  return response?.status === status || body?.statusCode === status;
}

/** The indexer answers 409 while a content update is already running. */
const isUpdateAlreadyRunning = (error: unknown) => hasHttpStatus(error, 409);

/** The indexer answers 403 when the user lacks the privilege to start an update. */
const isMissingPrivilege = (error: unknown) => hasHttpStatus(error, 403);

export const CheckForUpdatesButton: React.FC<CheckForUpdatesButtonProps> = ({
  onRequested,
  fill = false,
  dataTestSubj = 'ctiFeedCheckForUpdatesButton',
  updateInProgress = false,
  onUpdateRunning,
}) => {
  const [requesting, setRequesting] = useState(false);

  const handleClick = async () => {
    setRequesting(true);
    const { toasts } = getCore().notifications;
    try {
      await requestCtiContentUpdate();
      toasts.addSuccess({
        title: i18n.translate(
          'wazuhCheckUpdates.ctiFeed.checkForUpdatesButton.successToastTitle',
          { defaultMessage: 'Checking for updates' },
        ),
        text: i18n.translate(
          'wazuhCheckUpdates.ctiFeed.checkForUpdatesButton.successToastText',
          {
            defaultMessage:
              'The indexer is checking Wazuh CTI for new content. New content can take a few minutes to sync; Feed sync shows its progress.',
          },
        ),
        toastLifeTimeMs: 5000,
      });
      onUpdateRunning?.();
      await onRequested();
    } catch (error) {
      // Not a failure: the update this click asked for is already running. Show it as
      // running, as if the page had seen it start, instead of an error.
      if (isUpdateAlreadyRunning(error)) {
        onUpdateRunning?.();
        await onRequested();
        return;
      }
      const errorTitle = i18n.translate(
        'wazuhCheckUpdates.ctiFeed.checkForUpdatesButton.errorToastTitle',
        { defaultMessage: 'Could not check for updates' },
      );
      // A missing privilege is not a fault to debug: say who can do it, with no
      // exception or stack trace.
      if (isMissingPrivilege(error)) {
        toasts.addDanger({
          title: errorTitle,
          text: i18n.translate(
            'wazuhCheckUpdates.ctiFeed.checkForUpdatesButton.missingPrivilegeText',
            {
              defaultMessage:
                'Your user cannot start a CTI content update. Use a user with the all_access role, or ask your administrator for a role that holds the {privilege} privilege.',
              values: { privilege: CTI_CONTENT_UPDATE_PRIVILEGE },
            },
          ),
          'data-test-subj': 'ctiFeedCheckForUpdatesMissingPrivilege',
        });
        return;
      }
      toasts.addError(withHttpErrorBodyMessage(error), { title: errorTitle });
    } finally {
      setRequesting(false);
    }
  };

  const button = (
    <EuiButton
      fill={fill}
      iconType='refresh'
      isLoading={requesting}
      isDisabled={updateInProgress && !requesting}
      onClick={handleClick}
      data-test-subj={dataTestSubj}
    >
      {i18n.translate('wazuhCheckUpdates.ctiFeed.checkForUpdatesButton.label', {
        defaultMessage: 'Check for updates',
      })}
    </EuiButton>
  );

  if (!updateInProgress || requesting) {
    return button;
  }

  return (
    // On the left, so it does not cover the last check time under the button.
    <EuiToolTip
      position='left'
      content={i18n.translate(
        'wazuhCheckUpdates.ctiFeed.checkForUpdatesButton.updateInProgressTooltip',
        {
          defaultMessage:
            'A content update is in progress. Check for updates again once the feeds finish syncing.',
        },
      )}
      data-test-subj={`${dataTestSubj}InProgressTooltip`}
    >
      {button}
    </EuiToolTip>
  );
};
