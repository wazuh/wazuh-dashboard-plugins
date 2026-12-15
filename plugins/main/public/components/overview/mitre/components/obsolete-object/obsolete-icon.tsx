import React from 'react';
import { EuiToken } from '@elastic/eui';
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

/** The token of a status, for places with no room for a text badge. */
export const ObsoleteStatusIcon = ({
  status,
  decorative = false,
}: ObsoleteStatusIconProps) => (
  <EuiToken
    iconType={OBSOLETE_STATUS_ICON[status].icon}
    color={OBSOLETE_STATUS_ICON[status].color}
    fill='light'
    shape='square'
    size='s'
    style={{ verticalAlign: 'middle' }}
    data-test-subj={`mitreObsoleteIcon-${status}`}
    {...(decorative
      ? { 'aria-hidden': true }
      : // The token gives the label to its icon
        { 'aria-label': getObsoleteStatusLabel(status) })}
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
