import { i18n } from '@osd/i18n';
import { ObsoleteStatus } from '../../lib/obsolete-objects';

/** Icon of each status: a revoked object was swapped for another, a deprecated one was removed. */
export const OBSOLETE_STATUS_ICON: Record<ObsoleteStatus, string> = {
  deprecated: 'minusInCircle',
  revoked: 'inputOutput',
};

export const getObsoleteStatusLabel = (status: ObsoleteStatus) =>
  status === 'revoked'
    ? i18n.translate('wazuh.mitreAttack.obsoleteObject.status.revoked', {
        defaultMessage: 'Revoked',
      })
    : i18n.translate('wazuh.mitreAttack.obsoleteObject.status.deprecated', {
        defaultMessage: 'Deprecated',
      });

/** What a status means, for the legend and the tooltips. */
export const getObsoleteStatusDescription = (status: ObsoleteStatus) =>
  status === 'revoked'
    ? i18n.translate(
        'wazuh.mitreAttack.obsoleteObject.status.revokedDescription',
        { defaultMessage: 'Revoked: replaced by another one' },
      )
    : i18n.translate(
        'wazuh.mitreAttack.obsoleteObject.status.deprecatedDescription',
        {
          defaultMessage:
            'Deprecated: no longer maintained, with no replacement',
        },
      );
