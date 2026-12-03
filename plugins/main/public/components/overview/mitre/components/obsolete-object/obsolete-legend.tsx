import React from 'react';
import { i18n } from '@osd/i18n';
import { EuiFlexGroup, EuiFlexItem, EuiIcon, EuiText } from '@elastic/eui';
import { ObsoleteStatus } from '../../lib/obsolete-objects';
import {
  getObsoleteStatusDescription,
  OBSOLETE_STATUS_ICON,
} from './obsolete-status';

const STATUSES: ObsoleteStatus[] = ['deprecated', 'revoked'];

/** Explains the icons of ObsoleteIcon. Lists only the given statuses, in a fixed order. */
export const ObsoleteLegend = ({
  statuses,
}: {
  statuses: ObsoleteStatus[];
}) => {
  const shown = STATUSES.filter(status => statuses.includes(status));
  if (!shown.length) {
    return null;
  }
  return (
    <EuiFlexGroup
      gutterSize='m'
      alignItems='center'
      responsive={false}
      wrap
      role='list'
      aria-label={i18n.translate(
        'wazuh.mitreAttack.obsoleteObject.legend.ariaLabel',
        { defaultMessage: 'Legend' },
      )}
      data-test-subj='mitreObsoleteLegend'
    >
      {shown.map(status => (
        <EuiFlexItem key={status} grow={false} role='listitem'>
          <EuiText size='xs' color='subdued'>
            <EuiIcon
              type={OBSOLETE_STATUS_ICON[status]}
              color='warning'
              size='s'
              aria-hidden={true}
              style={{ marginRight: 4, verticalAlign: 'middle' }}
            />
            {getObsoleteStatusDescription(status)}
          </EuiText>
        </EuiFlexItem>
      ))}
    </EuiFlexGroup>
  );
};
