import { i18n } from '@osd/i18n';
import type { EuiTokenProps } from '@elastic/eui';
import { ObsoleteStatus } from '../../lib/obsolete-objects';

/** Token icon and color of each status. */
export const OBSOLETE_STATUS_ICON: Record<
  ObsoleteStatus,
  { icon: EuiTokenProps['iconType']; color: EuiTokenProps['color'] }
> = {
  deprecated: { icon: 'tokenNull', color: 'euiColorVis5' },
  revoked: { icon: 'tokenBoolean', color: 'euiColorVis2' },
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
