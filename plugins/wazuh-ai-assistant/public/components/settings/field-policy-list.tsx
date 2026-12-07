import React, { useState } from 'react';
import {
  EuiAccordion,
  EuiButton,
  EuiButtonIcon,
  EuiCode,
  EuiFieldSearch,
  EuiFieldText,
  EuiFlexGroup,
  EuiFlexItem,
  EuiNotificationBadge,
  EuiSelect,
  EuiSpacer,
  EuiText,
} from '@elastic/eui';
import { i18n } from '@osd/i18n';
import {
  FIELD_POLICY_GROUPS,
  FieldPolicyGroup,
  describeFieldPolicyField,
} from '../../../common/field-policy-labels';
import {
  FieldPolicyAction,
  FieldPolicyEntry,
} from '../../services/settings-service';

/** A field policy row as the Privacy draft holds it: `_isNew` marks a row added in this session. */
export type FieldPolicyDraftEntry = FieldPolicyEntry & { _isNew?: true };

// Exactly three selectable options — `allow-scan` is deliberately excluded here even though it
// stays a valid STORED action: `server/tools/privacy.ts` keeps `allow-scan` in the server-side
// `FieldPolicyAction` type so existing/default fields configured with it keep working and keep
// their server-side injection scan; this select just no longer offers picking it. See
// `toSelectableFieldPolicyAction` below for how an `allow-scan` row still displays (and
// round-trips) correctly.
type SelectableFieldPolicyAction = Exclude<FieldPolicyAction, 'allow-scan'>;

const FIELD_POLICY_ACTIONS: SelectableFieldPolicyAction[] = [
  'allow',
  'anonymize',
  'never',
];

const FIELD_POLICY_ACTION_LABELS: Record<SelectableFieldPolicyAction, string> =
  {
    allow: i18n.translate('wazuhAiAssistant.settings.privacy.action.allow', {
      defaultMessage: 'Allow',
    }),
    anonymize: i18n.translate(
      'wazuhAiAssistant.settings.privacy.action.anonymize',
      {
        defaultMessage: 'Anonymize',
      },
    ),
    never: i18n.translate('wazuhAiAssistant.settings.privacy.action.never', {
      defaultMessage: 'Never send',
    }),
  };

/**
 * Maps a STORED action (including the no-longer-selectable `allow-scan`) to what this dropdown
 * displays/selects. `allow-scan` reads as plain "Allow" — the word "scanned" never appears here —
 * while the underlying draft value is left completely alone by this function; it is a display-only
 * mapping fed to the `<EuiSelect>`'s `value`, never written back into the draft. A row this maps is
 * only ever actually rewritten to a new value when the admin explicitly changes it (the select's
 * own `onChange` below), so an untouched `allow-scan` row keeps that exact stored value and
 * round-trips unchanged on save.
 */
function toSelectableFieldPolicyAction(
  action: FieldPolicyAction,
): SelectableFieldPolicyAction {
  return action === 'allow-scan' ? 'allow' : action;
}

export interface FieldPolicyRow {
  entry: FieldPolicyDraftEntry;
  /** Position in the draft array, which the change and remove handlers address rows by. */
  index: number;
  /** Readable name, or `undefined` for a custom field the label catalog does not know. */
  label?: string;
}

export interface FieldPolicyRowGroup {
  group: FieldPolicyGroup;
  rows: FieldPolicyRow[];
}

/**
 * Splits the draft into the groups to display, applying the filter. Saved rows go to their group
 * (catalog order, rows in draft order, since the server resolves the first matching entry and
 * the draft order is meaningful). Rows added in this session stay apart, always shown whatever
 * the filter, so "Add field" never adds a row the admin cannot see.
 *
 * The filter matches the readable label, the id and the group name, case-insensitively.
 */
export function groupFieldPolicyRows(
  entries: FieldPolicyDraftEntry[],
  filter: string,
): { groups: FieldPolicyRowGroup[]; newRows: FieldPolicyRow[] } {
  const query = filter.trim().toLowerCase();
  const rowsByGroup = new Map<string, FieldPolicyRow[]>();
  const newRows: FieldPolicyRow[] = [];

  entries.forEach((entry, index) => {
    if (entry._isNew) {
      newRows.push({ entry, index });
      return;
    }
    const { group: groupId, label } = describeFieldPolicyField(entry.field);
    const group = FIELD_POLICY_GROUPS.find(
      candidate => candidate.id === groupId,
    );
    const matches =
      !query ||
      [entry.field, label, group?.label].some(text =>
        text?.toLowerCase().includes(query),
      );
    if (!matches) {
      return;
    }
    const rows = rowsByGroup.get(groupId) ?? [];
    rows.push({ entry, index, label });
    rowsByGroup.set(groupId, rows);
  });

  const groups = FIELD_POLICY_GROUPS.filter(group =>
    rowsByGroup.has(group.id),
  ).map(group => ({ group, rows: rowsByGroup.get(group.id)! }));
  return { groups, newRows };
}

interface FieldPolicyListProps {
  entries: FieldPolicyDraftEntry[];
  onChange: (index: number, patch: Partial<FieldPolicyEntry>) => void;
  onRemove: (index: number) => void;
  onAdd: () => void;
}

/**
 * The Privacy tab's field policy: one collapsible section per group, each row naming the field
 * by its readable label with the internal id as secondary text. A saved row's id is not editable
 * (its label would no longer describe it); a row added in this session keeps a text box until it
 * is saved.
 */
export const FieldPolicyList: React.FC<FieldPolicyListProps> = ({
  entries,
  onChange,
  onRemove,
  onAdd,
}) => {
  const [filter, setFilter] = useState('');
  // Groups the admin opened. Ignored while a filter is typed: then every group with a match is
  // open, so the matches are on screen without a click per group.
  const [openGroupIds, setOpenGroupIds] = useState<Set<string>>(new Set());

  const addButton = (
    <EuiButton size='s' iconType='plusInCircle' onClick={onAdd}>
      {i18n.translate('wazuhAiAssistant.settings.privacy.addField', {
        defaultMessage: 'Add field',
      })}
    </EuiButton>
  );

  if (entries.length === 0) {
    return (
      <>
        <EuiText size='s' color='subdued'>
          {i18n.translate(
            'wazuhAiAssistant.settings.privacy.fieldPolicyEmpty',
            { defaultMessage: 'No fields configured yet.' },
          )}
        </EuiText>
        <EuiSpacer size='s' />
        {addButton}
      </>
    );
  }

  const isFiltering = filter.trim() !== '';
  const { groups, newRows } = groupFieldPolicyRows(entries, filter);
  const matchCount =
    groups.reduce((total, { rows }) => total + rows.length, 0) + newRows.length;

  const toggleGroup = (groupId: string, isOpen: boolean) => {
    setOpenGroupIds(current => {
      const next = new Set(current);
      if (isOpen) {
        next.add(groupId);
      } else {
        next.delete(groupId);
      }
      return next;
    });
  };

  const renderRow = ({ entry, index, label }: FieldPolicyRow) => {
    // What the row's controls are named after: the readable label, else the id, else (a new row
    // not typed into yet) nothing, which falls back to the plain column names.
    const fieldName = label ?? entry.field;
    return (
      <React.Fragment key={index}>
        <EuiFlexGroup
          gutterSize='s'
          alignItems='center'
          responsive={false}
          data-test-subj='fieldPolicyRow'
        >
          <EuiFlexItem>
            {entry._isNew ? (
              <EuiFieldText
                fullWidth
                compressed
                placeholder={i18n.translate(
                  'wazuhAiAssistant.settings.privacy.fieldPlaceholder',
                  { defaultMessage: 'e.g. agent.name' },
                )}
                aria-label={i18n.translate(
                  'wazuhAiAssistant.settings.privacy.fieldColumnLabel',
                  { defaultMessage: 'Field' },
                )}
                value={entry.field}
                onChange={event =>
                  onChange(index, { field: event.target.value })
                }
              />
            ) : (
              <div className='wzFieldPolicy__name'>
                <EuiText size='s'>
                  {label ?? (
                    <EuiCode transparentBackground>{entry.field}</EuiCode>
                  )}
                </EuiText>
                {label && (
                  <EuiText size='xs' color='subdued'>
                    <EuiCode transparentBackground>{entry.field}</EuiCode>
                  </EuiText>
                )}
              </div>
            )}
          </EuiFlexItem>
          <EuiFlexItem grow={false} style={{ minWidth: 160 }}>
            <EuiSelect
              compressed
              aria-label={
                fieldName
                  ? i18n.translate(
                      'wazuhAiAssistant.settings.privacy.actionForFieldLabel',
                      {
                        defaultMessage: 'Action for {field}',
                        values: { field: fieldName },
                      },
                    )
                  : i18n.translate(
                      'wazuhAiAssistant.settings.privacy.actionColumnLabel',
                      { defaultMessage: 'Action' },
                    )
              }
              options={FIELD_POLICY_ACTIONS.map(action => ({
                value: action,
                text: FIELD_POLICY_ACTION_LABELS[action],
              }))}
              value={toSelectableFieldPolicyAction(entry.action)}
              onChange={event =>
                onChange(index, {
                  action: event.target.value as FieldPolicyAction,
                })
              }
            />
          </EuiFlexItem>
          <EuiFlexItem grow={false}>
            <EuiButtonIcon
              iconType='trash'
              color='danger'
              aria-label={
                fieldName
                  ? i18n.translate(
                      'wazuhAiAssistant.settings.privacy.removeNamedField',
                      {
                        defaultMessage: 'Remove {field}',
                        values: { field: fieldName },
                      },
                    )
                  : i18n.translate(
                      'wazuhAiAssistant.settings.privacy.removeField',
                      { defaultMessage: 'Remove field' },
                    )
              }
              onClick={() => onRemove(index)}
            />
          </EuiFlexItem>
        </EuiFlexGroup>
        <EuiSpacer size='xs' />
      </React.Fragment>
    );
  };

  return (
    <>
      <EuiFlexGroup gutterSize='s' alignItems='center' responsive={false}>
        <EuiFlexItem>
          <EuiFieldSearch
            compressed
            fullWidth
            placeholder={i18n.translate(
              'wazuhAiAssistant.settings.privacy.filterFields',
              { defaultMessage: 'Filter fields' },
            )}
            value={filter}
            onChange={event => setFilter(event.target.value)}
            isClearable
          />
        </EuiFlexItem>
        <EuiFlexItem grow={false}>
          {/* Live match count next to the search box, not just a filtered list — an admin typing a
              narrow term with zero hits otherwise has no signal that the search worked at all
              versus the field simply not existing. */}
          <EuiText size='xs' color='subdued'>
            {i18n.translate(
              'wazuhAiAssistant.settings.privacy.fieldPolicyFoundCount',
              {
                defaultMessage: '{count} found',
                values: { count: matchCount },
              },
            )}
          </EuiText>
        </EuiFlexItem>
      </EuiFlexGroup>
      <EuiSpacer size='s' />
      {matchCount === 0 ? (
        <>
          {/* Rows EXIST but the filter matched none of them, so the message names the term rather
              than telling the admin to add a field. */}
          <EuiText size='s' color='subdued'>
            {i18n.translate(
              'wazuhAiAssistant.settings.privacy.fieldPolicyNoMatches',
              {
                defaultMessage: 'No fields match “{filter}”.',
                values: { filter },
              },
            )}
          </EuiText>
          <EuiSpacer size='s' />
        </>
      ) : (
        <>
          {groups.map(({ group, rows }) => {
            const isOpen = isFiltering || openGroupIds.has(group.id);
            return (
              <EuiAccordion
                key={group.id}
                id={`wzFieldPolicyGroup-${group.id}`}
                className='wzFieldPolicy__group'
                data-test-subj={`fieldPolicyGroup-${group.id}`}
                buttonContent={group.label}
                extraAction={
                  <EuiNotificationBadge color='subdued'>
                    {rows.length}
                  </EuiNotificationBadge>
                }
                paddingSize='s'
                forceState={isOpen ? 'open' : 'closed'}
                onToggle={nextOpen => {
                  if (!isFiltering) {
                    toggleGroup(group.id, nextOpen);
                  }
                }}
              >
                {/* Rows mount only while the group is open: the full policy is over 150 rows,
                    each with its own select. */}
                {isOpen && rows.map(renderRow)}
              </EuiAccordion>
            );
          })}
          {newRows.length > 0 && (
            <>
              <EuiSpacer size='s' />
              <div className='wzFieldPolicy__newRows'>
                {newRows.map(renderRow)}
              </div>
            </>
          )}
          <EuiSpacer size='s' />
        </>
      )}
      {addButton}
    </>
  );
};
