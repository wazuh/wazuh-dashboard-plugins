import React from 'react';
import { FormattedMessage } from '@osd/i18n/react';
import { formatDuration } from '../utils/labels';

/** Whether and when the action is undone, as a sentence. */
export const RevertText = ({
  revert,
  seconds,
}: {
  revert: boolean;
  seconds: number;
}) =>
  revert ? (
    <FormattedMessage
      id='wazuh.responseAutomations.revertText.undone'
      defaultMessage='Undone after {time}.'
      values={{ time: <strong>{formatDuration(seconds)}</strong> }}
    />
  ) : (
    <FormattedMessage
      id='wazuh.responseAutomations.revertText.permanent'
      defaultMessage='Not undone automatically.'
    />
  );
