import React from 'react';
import { i18n } from '@osd/i18n';
import { EuiBadge } from '@elastic/eui';
import {
  getObsoleteStatus,
  MitreObsoleteFields,
} from '../../lib/obsolete-objects';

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
      {status === 'revoked'
        ? i18n.translate('wazuh.mitreAttack.obsoleteObject.badge.revoked', {
            defaultMessage: 'Revoked',
          })
        : i18n.translate('wazuh.mitreAttack.obsoleteObject.badge.deprecated', {
            defaultMessage: 'Deprecated',
          })}
    </EuiBadge>
  );
};
