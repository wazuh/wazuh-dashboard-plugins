import React from 'react';
import { EuiIcon } from '@elastic/eui';
import {
  getObsoleteStatus,
  MitreObsoleteFields,
} from '../../lib/obsolete-objects';
import {
  getObsoleteStatusLabel,
  OBSOLETE_STATUS_ICON,
} from './obsolete-status';

type ObsoleteIconProps = {
  item?: MitreObsoleteFields | null;
  className?: string;
  style?: React.CSSProperties;
};

/**
 * Compact mark of a deprecated or revoked MITRE ATT&CK object, for places with no room for a
 * badge. Pair it with ObsoleteLegend. Renders nothing for a current object.
 */
export const ObsoleteIcon = ({ item, className, style }: ObsoleteIconProps) => {
  const status = getObsoleteStatus(item);
  if (!status) {
    return null;
  }
  return (
    <EuiIcon
      type={OBSOLETE_STATUS_ICON[status]}
      color='warning'
      aria-label={getObsoleteStatusLabel(status)}
      className={className}
      style={style}
      data-test-subj={`mitreObsoleteIcon-${status}`}
    />
  );
};
