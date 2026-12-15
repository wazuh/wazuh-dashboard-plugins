import React from 'react';
import { EuiBadge } from '@elastic/eui';
import {
  getObsoleteStatus,
  MitreObsoleteFields,
} from '../../lib/obsolete-objects';
import { getObsoleteStatusLabel } from './obsolete-status';

/** Marks a deprecated or revoked MITRE ATT&CK object. Renders nothing for a current one. */
export const ObsoleteBadge = ({
  item,
}: {
  item?: MitreObsoleteFields | null;
}) => {
  const status = getObsoleteStatus(item);
  if (!status) {
    return null;
  }
  return (
    <EuiBadge color='warning' data-test-subj={`mitreObsoleteBadge-${status}`}>
      {getObsoleteStatusLabel(status)}
    </EuiBadge>
  );
};
