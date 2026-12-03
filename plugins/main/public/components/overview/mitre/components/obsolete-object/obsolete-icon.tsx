import React from 'react';
import { EuiBadge } from '@elastic/eui';
import {
  getObsoleteStatus,
  MitreObsoleteFields,
  ObsoleteStatus,
} from '../../lib/obsolete-objects';
import {
  getObsoleteStatusLabel,
  OBSOLETE_STATUS_ICON,
} from './obsolete-status';

type ObsoleteStatusIconProps = {
  status: ObsoleteStatus;
  /** Hidden from screen readers, for places where a text already says the status. */
  decorative?: boolean;
};

/** The icon of a status in a warning badge, for places with no room for the badge's text. */
export const ObsoleteStatusIcon = ({
  status,
  decorative = false,
}: ObsoleteStatusIconProps) => (
  <EuiBadge
    color='warning'
    iconType={OBSOLETE_STATUS_ICON[status]}
    style={{ padding: '0 4px', verticalAlign: 'middle' }}
    data-test-subj={`mitreObsoleteIcon-${status}`}
    {...(decorative
      ? { 'aria-hidden': true }
      : { role: 'img', 'aria-label': getObsoleteStatusLabel(status) })}
  />
);

/**
 * Compact mark of a deprecated or revoked MITRE ATT&CK object. Pair it with ObsoleteLegend.
 * Renders nothing for a current object.
 */
export const ObsoleteIcon = ({
  item,
}: {
  item?: MitreObsoleteFields | null;
}) => {
  const status = getObsoleteStatus(item);
  return status ? <ObsoleteStatusIcon status={status} /> : null;
};
