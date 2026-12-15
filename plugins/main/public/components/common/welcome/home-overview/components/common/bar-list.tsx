import React from 'react';
import { i18n } from '@osd/i18n';
import { EuiProgress, EuiLink, EuiText, EuiToolTip } from '@elastic/eui';
import { TopItem } from '../../interfaces/types';
import { formatHomeNumber } from '../../lib/format-number';
import { getCore } from '../../../../../../kibana-services';
import { RedirectAppLinks } from '../../../../../../../../../src/plugins/opensearch_dashboards_react/public';
import { EmptyState } from './empty-state';
import { WIDGET_LOADING_MIN_HEIGHT } from './widget-group';
import { ListTitle, MoreItemsNote, getMissingSlots } from './list-chrome';
import { HOME_OVERVIEW_COLOR } from '../../lib/theme-colors';
import { NON_TITLE_LINK_STYLE } from '../../lib/constants';

export interface BarListProps {
  items: TopItem[];
  /** Small caption above the list, e.g. "Top 5 modified files". */
  title?: React.ReactNode;
  /** Text of a row. Defaults to the key, which links and selections keep using. */
  getLabel?: (item: TopItem) => string;
  getHref?: (item: TopItem) => string | undefined;
  onSelect?: (item: TopItem) => void;
  /** Tooltip of a row's link, e.g. where the click lands. Only for linked rows. */
  getTooltip?: (item: TopItem) => React.ReactNode;
  emptyMessage?: React.ReactNode;
  totalSlots?: number;
  moreItemsMessage?: React.ReactNode;
  barColor?: string;
  ['data-test-subj']?: string;
}

/** Wraps a row label in its tooltip, keeping the label truncated. */
const withTooltip = (label: React.ReactElement, content?: React.ReactNode) =>
  content ? (
    <EuiToolTip
      position='top'
      content={content}
      anchorClassName='eui-textTruncate'
    >
      {label}
    </EuiToolTip>
  ) : (
    label
  );

export const BarList: React.FC<BarListProps> = ({
  items,
  title,
  getLabel,
  getHref,
  onSelect,
  getTooltip,
  emptyMessage,
  totalSlots,
  moreItemsMessage = i18n.translate(
    'wazuh.common.homeOverviewList.noMoreItems',
    { defaultMessage: 'No more items to display' },
  ),
  barColor = HOME_OVERVIEW_COLOR.info,
  ...rest
}) => {
  const testSubj = rest['data-test-subj'];
  const max = Math.max(1, ...items.map(item => item.count));
  const isInteractive = Boolean(getHref || onSelect);
  const missingSlots = getMissingSlots(items.length, totalSlots);
  const labelOf = (item: TopItem) => getLabel?.(item) ?? item.key;

  return (
    <div data-test-subj={testSubj}>
      {title && <ListTitle>{title}</ListTitle>}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, max-content) 1fr max-content',
          columnGap: 8,
          rowGap: 10,
          alignItems: 'center',
          width: '100%',
        }}
      >
        {items.length === 0 ? (
          <EmptyState
            message={emptyMessage}
            minHeight={WIDGET_LOADING_MIN_HEIGHT.list}
            style={{ gridColumn: '1 / -1' }}
            data-test-subj={testSubj ? `${testSubj}-empty` : undefined}
          />
        ) : (
          items.map(item => (
            <React.Fragment key={item.key}>
              <EuiText
                size='s'
                className='eui-textTruncate'
                style={{ overflow: 'hidden' }}
              >
                {isInteractive ? (
                  <RedirectAppLinks application={getCore().application}>
                    {withTooltip(
                      <EuiLink
                        style={NON_TITLE_LINK_STYLE}
                        href={getHref?.(item)}
                        onClick={onSelect ? () => onSelect(item) : undefined}
                      >
                        {labelOf(item)}
                      </EuiLink>,
                      getTooltip?.(item),
                    )}
                  </RedirectAppLinks>
                ) : (
                  <span
                    style={{
                      cursor: 'default',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                    title={labelOf(item)}
                  >
                    {labelOf(item)}
                  </span>
                )}
              </EuiText>
              <div style={{ padding: '6px 0' }}>
                <EuiProgress
                  value={item.count}
                  max={max}
                  size='m'
                  color={barColor}
                />
              </div>
              <EuiText size='s' className='tab-num'>
                {formatHomeNumber(item.count)}
              </EuiText>
            </React.Fragment>
          ))
        )}
        {missingSlots.showNote && (
          <MoreItemsNote
            message={moreItemsMessage}
            missingSlots={missingSlots.count}
            style={{ gridColumn: '1 / -1' }}
          />
        )}
      </div>
    </div>
  );
};
