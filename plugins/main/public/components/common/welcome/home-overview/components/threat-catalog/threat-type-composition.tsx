import React from 'react';
import { i18n } from '@osd/i18n';
import { euiPaletteColorBlind } from '@elastic/eui';
import {
  DistributionBar,
  DistributionBarSegment,
  WidgetGroupBody,
} from '../common';
import { DataGroupResult } from '../../interfaces/data-group';
import { TopItem } from '../../interfaces/types';
import { formatHomeNumber } from '../../lib/format-number';
import { getMalwareRoleLabel } from '../../../../../cti-explorer/utils/labels';

export interface ThreatTypeCompositionProps {
  /** Top threat types in the catalog (`document.software.type`), by indicator count. */
  byThreatType: DataGroupResult<TopItem[]>;
}

/** Short tokens in these terms are acronyms (`cc`, `c2`, `apt`). */
const ACRONYM_MAX_LENGTH = 3;

/** Readable form of a threat type the CTI Explorer labels do not know. */
function formatUnknownThreatType(key: string): string {
  const words = key
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map(word =>
      word.length <= ACRONYM_MAX_LENGTH ? word.toUpperCase() : word,
    );
  if (words.length === 0) {
    return key;
  }
  const [first, ...rest] = words;
  return [first.charAt(0).toUpperCase() + first.slice(1), ...rest].join(' ');
}

/** The CTI Explorer label of a threat type, so both pages name it alike. */
function threatTypeLabel(key: string): string {
  const label = getMalwareRoleLabel(key);
  return label === key ? formatUnknownThreatType(key) : label;
}

/** Threat types carry no severity, so they take the categorical palette. */
const PALETTE = euiPaletteColorBlind();

export const ThreatTypeComposition: React.FC<ThreatTypeCompositionProps> = ({
  byThreatType,
}) => {
  const items = byThreatType.data ?? [];
  const segments: DistributionBarSegment[] = items.map((item, index) => ({
    key: item.key,
    label: threatTypeLabel(item.key),
    count: item.count,
    color: PALETTE[index % PALETTE.length],
    // The raw term, so the indexed value stays recoverable from the UI.
    tooltip: i18n.translate(
      'wazuh.common.homeOverviewDistributionBar.segmentTooltip',
      {
        defaultMessage: '{label}: {count}',
        values: { label: item.key, count: formatHomeNumber(item.count) },
      },
    ),
  }));

  return (
    <WidgetGroupBody
      status={byThreatType.status}
      errorLabel={byThreatType.error?.message}
      showManageIndexPatternsLink={
        byThreatType.error?.kind === 'index-pattern-missing'
      }
      isPermissionDenied={byThreatType.error?.kind === 'permission-denied'}
    >
      <DistributionBar
        segments={segments}
        headline={
          segments.length > 0
            ? i18n.translate(
                'wazuh.common.homeOverviewThreatCatalog.topThreatTypes',
                { defaultMessage: 'Top IOCs by threat type' },
              )
            : undefined
        }
        emptyMessage={i18n.translate(
          'wazuh.common.homeOverviewThreatCatalog.noThreatTypes',
          { defaultMessage: 'No threat types in the catalog' },
        )}
        data-test-subj='threat-catalog-threat-types'
      />
    </WidgetGroupBody>
  );
};
