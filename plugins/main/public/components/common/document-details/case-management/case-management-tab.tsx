/*
 * Wazuh app - Case management form tab for the Document details flyout
 * Copyright (C) 2015-2025 Wazuh, Inc.
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * Find more information about this on the LICENSE file.
 */

import React, { useCallback, useState } from 'react';
import {
  EuiBadge,
  EuiButton,
  EuiButtonEmpty,
  EuiButtonIcon,
  EuiCallOut,
  EuiComboBox,
  EuiComment,
  EuiCommentList,
  EuiConfirmModal,
  EuiFieldText,
  EuiFlexGroup,
  EuiFlexItem,
  EuiForm,
  EuiFormLabel,
  EuiFormRow,
  EuiLoadingSpinner,
  EuiOverlayMask,
  EuiOutsideClickDetector,
  EuiSpacer,
  EuiSuperSelect,
  EuiText,
  EuiTextArea,
  EuiTitle,
  EuiToolTip,
  EuiAccordion,
  EuiAvatar,
  htmlIdGenerator,
} from '@elastic/eui';
import { i18n } from '@osd/i18n';
import { formatUIDate } from '../../../../react-services';
import {
  CaseComment,
  CaseData,
  CasePriority,
  CaseSeverity,
  CaseStatus,
  CaseTLP,
  MAX_CASE_COMMENTS,
} from './case-management-service';
import {
  CaseManagementFormDocument,
  useCaseManagementForm,
} from './use-case-management-form';
import { useReportUnsavedChanges } from '../../unsaved-changes-guard';
import { isStateIndex, StateCaseInfo } from './state-case-info';
import './case-management-tab.scss';

const CASE_STATUS_OPTIONS: Array<{
  value: CaseStatus;
  text: string;
  description: string;
}> = [
  {
    value: 'active',
    text: i18n.translate('wazuh.common.caseManagementStatus.active', {
      defaultMessage: 'Active',
    }),
    description: i18n.translate(
      'wazuh.common.caseManagementStatus.activeDescription',
      { defaultMessage: 'Open. No one is working on it yet.' },
    ),
  },
  {
    value: 'acknowledged',
    text: i18n.translate('wazuh.common.caseManagementStatus.acknowledged', {
      defaultMessage: 'Acknowledged',
    }),
    description: i18n.translate(
      'wazuh.common.caseManagementStatus.acknowledgedDescription',
      { defaultMessage: 'Open. Someone is working on it.' },
    ),
  },
  {
    value: 'completed',
    text: i18n.translate('wazuh.common.caseManagementStatus.completed', {
      defaultMessage: 'Completed',
    }),
    description: i18n.translate(
      'wazuh.common.caseManagementStatus.completedDescription',
      { defaultMessage: 'Closed. No more work needed.' },
    ),
  },
  {
    value: 'audit',
    text: i18n.translate('wazuh.common.caseManagementStatus.audit', {
      defaultMessage: 'Audit',
    }),
    description: i18n.translate(
      'wazuh.common.caseManagementStatus.auditDescription',
      { defaultMessage: 'Kept for review or compliance.' },
    ),
  },
  {
    value: 'error',
    text: i18n.translate('wazuh.common.caseManagementStatus.error', {
      defaultMessage: 'Error',
    }),
    description: i18n.translate(
      'wazuh.common.caseManagementStatus.errorDescription',
      { defaultMessage: 'Marked as a mistake, for example a false positive.' },
    ),
  },
  {
    value: 'deleted',
    text: i18n.translate('wazuh.common.caseManagementStatus.deleted', {
      defaultMessage: 'Deleted',
    }),
    description: i18n.translate(
      'wazuh.common.caseManagementStatus.deletedDescription',
      { defaultMessage: 'Marked as removed. Kept for history.' },
    ),
  },
];

const CASE_SEVERITY_OPTIONS: Array<{ value: CaseSeverity; text: string }> = [
  {
    value: 'informational',
    text: i18n.translate('wazuh.common.caseManagementSeverity.informational', {
      defaultMessage: 'Informational',
    }),
  },
  {
    value: 'low',
    text: i18n.translate('wazuh.common.caseManagementSeverity.low', {
      defaultMessage: 'Low',
    }),
  },
  {
    value: 'medium',
    text: i18n.translate('wazuh.common.caseManagementSeverity.medium', {
      defaultMessage: 'Medium',
    }),
  },
  {
    value: 'high',
    text: i18n.translate('wazuh.common.caseManagementSeverity.high', {
      defaultMessage: 'High',
    }),
  },
  {
    value: 'critical',
    text: i18n.translate('wazuh.common.caseManagementSeverity.critical', {
      defaultMessage: 'Critical',
    }),
  },
];

const EMPTY_OPTION = { value: '' as const, text: '—' };

const CASE_PRIORITY_OPTIONS: Array<{ value: CasePriority | ''; text: string }> =
  [
    EMPTY_OPTION,
    {
      value: 'urgent',
      text: i18n.translate('wazuh.common.caseManagementPriority.urgent', {
        defaultMessage: 'Urgent',
      }),
    },
    {
      value: 'high',
      text: i18n.translate('wazuh.common.caseManagementPriority.high', {
        defaultMessage: 'High',
      }),
    },
    {
      value: 'medium',
      text: i18n.translate('wazuh.common.caseManagementPriority.medium', {
        defaultMessage: 'Medium',
      }),
    },
    {
      value: 'low',
      text: i18n.translate('wazuh.common.caseManagementPriority.low', {
        defaultMessage: 'Low',
      }),
    },
  ];

const CASE_TLP_OPTIONS: Array<{
  value: CaseTLP | '';
  text: string;
  description?: string;
}> = [
  EMPTY_OPTION,
  {
    value: 'TLP:RED',
    text: 'TLP:RED',
    description: i18n.translate(
      'wazuh.common.caseManagementTlp.redDescription',
      {
        defaultMessage: 'Not for disclosure, restricted to participants only.',
      },
    ),
  },
  {
    value: 'TLP:AMBER',
    text: 'TLP:AMBER',
    description: i18n.translate(
      'wazuh.common.caseManagementTlp.amberDescription',
      {
        defaultMessage:
          "Limited disclosure, restricted to participants' organization and its clients.",
      },
    ),
  },
  {
    value: 'TLP:GREEN',
    text: 'TLP:GREEN',
    description: i18n.translate(
      'wazuh.common.caseManagementTlp.greenDescription',
      { defaultMessage: 'Limited disclosure, restricted to the community.' },
    ),
  },
  {
    value: 'TLP:CLEAR',
    text: 'TLP:CLEAR',
    description: i18n.translate(
      'wazuh.common.caseManagementTlp.clearDescription',
      { defaultMessage: 'Disclosure is not limited.' },
    ),
  },
];

const STATUS_BADGE_COLOR: Record<CaseStatus, string> = {
  active: 'primary',
  acknowledged: 'warning',
  completed: 'success',
  audit: 'accent',
  error: 'danger',
  deleted: 'default',
};

const SEVERITY_BADGE_COLOR: Record<CaseSeverity, string> = {
  informational: 'default',
  low: 'success',
  medium: 'warning',
  high: 'accent',
  critical: 'danger',
};

const PRIORITY_BADGE_COLOR: Record<CasePriority, string> = {
  low: 'default',
  medium: 'warning',
  high: 'accent',
  urgent: 'danger',
};

const TLP_BADGE_COLOR: Record<CaseTLP, string> = {
  'TLP:RED': 'danger',
  'TLP:AMBER': 'warning',
  'TLP:GREEN': 'success',
  'TLP:CLEAR': 'hollow',
};

const findOption = <T extends { value: string }>(
  options: T[],
  value: string | undefined,
): T | undefined => options.find(option => option.value === value);

const optionText = (
  options: Array<{ value: string; text: string }>,
  value: string | undefined,
): string | undefined => findOption(options, value)?.text;

const toSuperSelectOptions = <T extends string>(
  options: Array<{ value: T; text: string; description?: string }>,
) =>
  options.map(({ value, text, description }) => ({
    value,
    inputDisplay: text,
    dropdownDisplay: description ? (
      <>
        <strong>{text}</strong>
        <EuiText size='s' color='subdued'>
          <p>{description}</p>
        </EuiText>
      </>
    ) : (
      text
    ),
  }));

// names a select button by field and value; OUI renders inputDisplay twice, so no ids there
const SelectName: React.FC<{
  nameId: string;
  name: string;
  valueId: string;
  value?: string;
}> = ({ nameId, name, valueId, value }) => (
  <>
    <span id={nameId} hidden>
      {name}
    </span>
    <span id={valueId} hidden>
      {value}
    </span>
  </>
);

// tabIndex lets keyboard users open the tooltip
const DescribedBadge: React.FC<{ color: string; description?: string }> = ({
  color,
  description,
  children,
}) => {
  const badge = <EuiBadge color={color}>{children}</EuiBadge>;
  return description ? (
    <EuiToolTip content={description}>
      <span tabIndex={0}>{badge}</span>
    </EuiToolTip>
  ) : (
    badge
  );
};

const renderTwoColumnRows = (
  items: Array<{
    title: string;
    description: React.ReactNode;
    fullWidth?: boolean;
  }>,
) => {
  const rows: Array<typeof items> = [];
  let pending: (typeof items)[number] | undefined;
  for (const item of items) {
    if (item.fullWidth) {
      if (pending) {
        rows.push([pending]);
        pending = undefined;
      }
      rows.push([item]);
    } else if (pending) {
      rows.push([pending, item]);
      pending = undefined;
    } else {
      pending = item;
    }
  }
  if (pending) {
    rows.push([pending]);
  }
  return rows.map((row, rowIndex) => (
    <React.Fragment key={row[0].title}>
      {rowIndex > 0 && <EuiSpacer />}
      <EuiFlexGroup justifyContent='flexEnd'>
        {row.map(item => (
          <EuiFlexItem key={item.title}>
            <EuiFormLabel>{item.title}</EuiFormLabel>
            <EuiSpacer size='s' />
            {typeof item.description === 'string' ? (
              <EuiText size='s'>{item.description}</EuiText>
            ) : (
              <div>{item.description}</div>
            )}
          </EuiFlexItem>
        ))}
      </EuiFlexGroup>
    </React.Fragment>
  ));
};

interface CaseManagementTabProps {
  document: CaseManagementFormDocument;
  onSaveSuccess?: (caseData: CaseData | null) => void;
}

export const CaseManagementTab: React.FC<CaseManagementTabProps> = ({
  document,
  onSaveSuccess,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [fieldIds] = useState(() => {
    const id = htmlIdGenerator('caseManagement')();
    return {
      statusName: `${id}-statusName`,
      severityName: `${id}-severityName`,
      severityValue: `${id}-severityValue`,
      priorityName: `${id}-priorityName`,
      priorityValue: `${id}-priorityValue`,
      statusValue: `${id}-statusValue`,
      tlpLabel: `${id}-tlpLabel`,
      tlpValue: `${id}-tlpValue`,
    };
  });
  const [isCleanModalVisible, setIsCleanModalVisible] = useState(false);
  const [editingCommentKey, setEditingCommentKey] = useState<
    string | undefined
  >();
  const [editingCommentDraft, setEditingCommentDraft] = useState('');
  const [deletingCommentKey, setDeletingCommentKey] = useState<
    string | undefined
  >();

  const stopEditingComment = useCallback(() => {
    setEditingCommentKey(undefined);
    setEditingCommentDraft('');
  }, []);

  const handleOperationSuccess = useCallback(
    (caseData: CaseData | null) => {
      setIsEditing(false);
      stopEditingComment();
      onSaveSuccess?.(caseData);
    },
    [onSaveSuccess, stopEditingComment],
  );

  const {
    status,
    title,
    description,
    severity,
    priority,
    tlp,
    tags,
    comments,
    newComment,
    currentUsername,
    caseUsername,
    isLoadingCase,
    loadFailed,
    existingCreatedAt,
    existingUpdatedAt,
    isSaving,
    isCleaning,
    isSavingComment,
    isDirty,
    hasUnsavedChanges,
    isNewCase,
    setStatus,
    setTitle,
    setDescription,
    setSeverity,
    setPriority,
    setTlp,
    setTags,
    handleTagCreate,
    setNewComment,
    handleCommentAdd,
    handleCommentEditSave,
    handleCommentDelete,
    handleSave,
    handleClean,
    handleReset,
    // Comment saves patch the host grid through the tab's own onSaveSuccess
    // but must not leave edit mode nor close the inline comment editor.
  } = useCaseManagementForm(document, handleOperationSuccess, onSaveSuccess);
  const statusOption = findOption(CASE_STATUS_OPTIONS, status);

  const openCleanModal = useCallback(() => setIsCleanModalVisible(true), []);
  const closeCleanModal = useCallback(() => setIsCleanModalVisible(false), []);
  const confirmClean = useCallback(async () => {
    closeCleanModal();
    await handleClean();
  }, [closeCleanModal, handleClean]);

  const closeDeleteCommentModal = useCallback(
    () => setDeletingCommentKey(undefined),
    [],
  );
  const confirmDeleteComment = useCallback(async () => {
    if (!deletingCommentKey) {
      return;
    }
    const commentKey = deletingCommentKey;
    setDeletingCommentKey(undefined);
    if (editingCommentKey === commentKey) {
      stopEditingComment();
    }
    await handleCommentDelete(commentKey);
  }, [
    deletingCommentKey,
    editingCommentKey,
    stopEditingComment,
    handleCommentDelete,
  ]);

  useReportUnsavedChanges(hasUnsavedChanges || editingCommentKey !== undefined);

  if (isLoadingCase) {
    return (
      <EuiFlexGroup
        justifyContent='center'
        alignItems='center'
        style={{ padding: '32px' }}
      >
        <EuiFlexItem grow={false}>
          <EuiLoadingSpinner size='l' />
        </EuiFlexItem>
      </EuiFlexGroup>
    );
  }

  if (loadFailed) {
    return (
      <div style={{ padding: '16px' }}>
        <EuiCallOut
          title={i18n.translate(
            'wazuh.common.caseManagementTab.loadErrorTitle',
            { defaultMessage: 'Could not load the case data' },
          )}
          color='danger'
          iconType='alert'
        >
          {i18n.translate('wazuh.common.caseManagementTab.loadErrorBody', {
            defaultMessage: 'Reopen the document details to retry.',
          })}
        </EuiCallOut>
      </div>
    );
  }

  const showForm = isEditing || isNewCase;
  const commentLimitReached = comments.length >= MAX_CASE_COMMENTS;

  const renderCommentsThread = () => (
    <EuiAccordion
      id='case-comments-accordion'
      buttonContent={
        <EuiTitle size='xxs'>
          <h4>
            {i18n.translate('wazuh.common.caseManagementTab.commentsTitle', {
              defaultMessage: 'Comments ({count}/{max})',
              values: { count: comments.length, max: MAX_CASE_COMMENTS },
            })}
          </h4>
        </EuiTitle>
      }
    >
      <EuiSpacer size='l' />
      {!comments.length ? (
        <EuiText size='s' color='subdued'>
          {i18n.translate('wazuh.common.caseManagementTab.noComments', {
            defaultMessage: 'No comments yet.',
          })}
        </EuiText>
      ) : (
        <EuiCommentList>
          {comments.map((comment: CaseComment, index: number) => {
            const commentKey = comment.created_at;
            const isOwn = Boolean(
              currentUsername &&
                commentKey &&
                comment.author === currentUsername,
            );
            const isEditingThis =
              !!commentKey && editingCommentKey === commentKey;
            const wasEdited =
              comment.updated_at && comment.updated_at !== comment.created_at;
            const timestamp = comment.created_at ? (
              <>
                {formatUIDate(comment.created_at)}
                {wasEdited && (
                  <>
                    {' - '}
                    <EuiToolTip
                      content={formatUIDate(comment.updated_at as string)}
                    >
                      <em>
                        {i18n.translate(
                          'wazuh.common.caseManagementTab.commentEdited',
                          { defaultMessage: 'Edited' },
                        )}
                      </em>
                    </EuiToolTip>
                  </>
                )}
              </>
            ) : undefined;

            return (
              <EuiComment
                key={commentKey ?? `comment-${index}`}
                username={comment.author ?? '—'}
                timelineIcon={
                  <EuiAvatar size='l' name={comment.author ?? '—'} />
                }
                timestamp={timestamp}
                actions={
                  isOwn && !isEditingThis ? (
                    <EuiFlexGroup
                      gutterSize='xs'
                      justifyContent='flexEnd'
                      responsive={false}
                    >
                      <EuiFlexItem grow={false}>
                        <EuiToolTip
                          content={i18n.translate(
                            'wazuh.common.caseManagementTab.editCommentTooltip',
                            { defaultMessage: 'Edit comment' },
                          )}
                        >
                          <EuiButtonIcon
                            iconType='pencil'
                            color='text'
                            aria-label={i18n.translate(
                              'wazuh.common.caseManagementTab.editCommentAriaLabel',
                              { defaultMessage: 'Edit comment' },
                            )}
                            isDisabled={
                              isSaving ||
                              isCleaning ||
                              isSavingComment ||
                              // One inline edit at a time: switching pencils would
                              // silently discard the current draft.
                              editingCommentKey !== undefined
                            }
                            onClick={() => {
                              setEditingCommentKey(commentKey);
                              setEditingCommentDraft(comment.comment ?? '');
                            }}
                          />
                        </EuiToolTip>
                      </EuiFlexItem>
                      <EuiFlexItem grow={false}>
                        <EuiToolTip
                          content={i18n.translate(
                            'wazuh.common.caseManagementTab.deleteCommentTooltip',
                            { defaultMessage: 'Delete comment' },
                          )}
                        >
                          <EuiButtonIcon
                            iconType='trash'
                            color='danger'
                            aria-label={i18n.translate(
                              'wazuh.common.caseManagementTab.deleteCommentAriaLabel',
                              { defaultMessage: 'Delete comment' },
                            )}
                            isDisabled={
                              isSaving ||
                              isCleaning ||
                              isSavingComment ||
                              // One inline edit at a time: deleting while another
                              // comment's edit is open would discard its draft.
                              editingCommentKey !== undefined
                            }
                            onClick={() => setDeletingCommentKey(commentKey)}
                          />
                        </EuiToolTip>
                      </EuiFlexItem>
                    </EuiFlexGroup>
                  ) : undefined
                }
              >
                {isEditingThis ? (
                  <>
                    <EuiTextArea
                      value={editingCommentDraft}
                      onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                        setEditingCommentDraft(e.target.value)
                      }
                      rows={3}
                      fullWidth
                      resize='vertical'
                      disabled={isSavingComment}
                      aria-label={i18n.translate(
                        'wazuh.common.caseManagementTab.editCommentTextAriaLabel',
                        { defaultMessage: 'Edit comment text' },
                      )}
                    />
                    <EuiSpacer size='xs' />
                    <EuiFlexGroup
                      gutterSize='xs'
                      justifyContent='flexEnd'
                      responsive={false}
                    >
                      <EuiFlexItem grow={false}>
                        <EuiToolTip
                          content={i18n.translate(
                            'wazuh.common.caseManagementTab.cancelCommentEditTooltip',
                            { defaultMessage: 'Cancel' },
                          )}
                        >
                          <EuiButtonIcon
                            iconType='cross'
                            color='danger'
                            aria-label={i18n.translate(
                              'wazuh.common.caseManagementTab.cancelCommentEditAriaLabel',
                              { defaultMessage: 'Cancel comment edit' },
                            )}
                            isDisabled={isSavingComment}
                            onClick={stopEditingComment}
                          />
                        </EuiToolTip>
                      </EuiFlexItem>
                      <EuiFlexItem grow={false}>
                        <EuiToolTip
                          content={i18n.translate(
                            'wazuh.common.caseManagementTab.saveCommentTooltip',
                            { defaultMessage: 'Save comment' },
                          )}
                        >
                          <EuiButtonIcon
                            iconType='check'
                            aria-label={i18n.translate(
                              'wazuh.common.caseManagementTab.saveCommentAriaLabel',
                              { defaultMessage: 'Save comment' },
                            )}
                            isDisabled={
                              !editingCommentDraft.trim() ||
                              isSaving ||
                              isCleaning ||
                              isSavingComment
                            }
                            onClick={async () => {
                              const saved = await handleCommentEditSave(
                                commentKey as string,
                                editingCommentDraft,
                              );
                              // On failure the editor stays open so the typed
                              // text is not lost.
                              if (saved) {
                                stopEditingComment();
                              }
                            }}
                          />
                        </EuiToolTip>
                      </EuiFlexItem>
                    </EuiFlexGroup>
                  </>
                ) : (
                  <EuiText size='s' style={{ textAlign: 'justify' }}>
                    {comment.comment ?? ''}
                  </EuiText>
                )}
              </EuiComment>
            );
          })}
        </EuiCommentList>
      )}
    </EuiAccordion>
  );

  const summaryItems = [
    {
      title: i18n.translate('wazuh.common.caseManagementSummary.title', {
        defaultMessage: 'Title',
      }),
      description: title || '—',
      fullWidth: true,
    },
    {
      title: i18n.translate('wazuh.common.caseManagementSummary.description', {
        defaultMessage: 'Description',
      }),
      description: description ? (
        <EuiText size='s' style={{ textAlign: 'justify' }}>
          {description}
        </EuiText>
      ) : (
        '—'
      ),
      fullWidth: true,
    },
  ];

  const shortItems = [
    {
      title: i18n.translate('wazuh.common.caseManagementSummary.severity', {
        defaultMessage: 'Severity',
      }),
      description: severity ? (
        <EuiBadge color={SEVERITY_BADGE_COLOR[severity]}>
          {optionText(CASE_SEVERITY_OPTIONS, severity)}
        </EuiBadge>
      ) : (
        '—'
      ),
    },
    {
      title: i18n.translate('wazuh.common.caseManagementSummary.priority', {
        defaultMessage: 'Priority',
      }),
      description: priority ? (
        <EuiBadge color={PRIORITY_BADGE_COLOR[priority]}>
          {optionText(CASE_PRIORITY_OPTIONS, priority)}
        </EuiBadge>
      ) : (
        '—'
      ),
    },
    {
      title: i18n.translate('wazuh.common.caseManagementSummary.tlp', {
        defaultMessage: 'TLP',
      }),
      description: tlp ? (
        <DescribedBadge
          color={TLP_BADGE_COLOR[tlp]}
          description={findOption(CASE_TLP_OPTIONS, tlp)?.description}
        >
          {tlp}
        </DescribedBadge>
      ) : (
        '—'
      ),
    },
  ];

  const tagsItem = {
    title: i18n.translate('wazuh.common.caseManagementSummary.tags', {
      defaultMessage: 'Tags',
    }),
    description: tags.length
      ? tags.map(tag => (
          <EuiBadge key={tag.label} color='hollow'>
            {tag.label}
          </EuiBadge>
        ))
      : '—',
    fullWidth: true,
  };

  const metadataItems = [
    ...(!isNewCase
      ? [
          {
            title: i18n.translate('wazuh.common.caseManagementSummary.user', {
              defaultMessage: 'User',
            }),
            description: caseUsername || '—',
          },
        ]
      : []),
    ...(existingCreatedAt
      ? [
          {
            title: i18n.translate(
              'wazuh.common.caseManagementSummary.createdAt',
              { defaultMessage: 'Created at' },
            ),
            description: formatUIDate(existingCreatedAt),
          },
        ]
      : []),
    ...(existingUpdatedAt
      ? [
          {
            title: i18n.translate(
              'wazuh.common.caseManagementSummary.updatedAt',
              { defaultMessage: 'Updated at' },
            ),
            description: formatUIDate(existingUpdatedAt),
          },
        ]
      : []),
  ];

  return (
    <EuiFlexGroup direction='column' gutterSize='m' style={{ padding: '16px' }}>
      {isCleanModalVisible && (
        <EuiOverlayMask>
          <EuiOutsideClickDetector onOutsideClick={closeCleanModal}>
            <EuiConfirmModal
              title={i18n.translate(
                'wazuh.common.caseManagementCleanModal.title',
                { defaultMessage: 'Clean case' },
              )}
              onCancel={closeCleanModal}
              onConfirm={confirmClean}
              cancelButtonText={i18n.translate(
                'wazuh.common.caseManagementCleanModal.cancelButton',
                { defaultMessage: 'Cancel' },
              )}
              confirmButtonText={i18n.translate(
                'wazuh.common.caseManagementCleanModal.confirmButton',
                { defaultMessage: 'Clean' },
              )}
              buttonColor='danger'
              defaultFocusedButton='confirm'
            >
              {i18n.translate('wazuh.common.caseManagementCleanModal.body', {
                defaultMessage:
                  'This action removes the case data from the document, comments included, and cannot be undone. To keep the case for history, set its status to Deleted instead.',
              })}
            </EuiConfirmModal>
          </EuiOutsideClickDetector>
        </EuiOverlayMask>
      )}

      {deletingCommentKey !== undefined && (
        <EuiOverlayMask>
          <EuiOutsideClickDetector onOutsideClick={closeDeleteCommentModal}>
            <EuiConfirmModal
              title={i18n.translate(
                'wazuh.common.caseManagementDeleteCommentModal.title',
                { defaultMessage: 'Delete comment' },
              )}
              onCancel={closeDeleteCommentModal}
              onConfirm={confirmDeleteComment}
              cancelButtonText={i18n.translate(
                'wazuh.common.caseManagementDeleteCommentModal.cancelButton',
                { defaultMessage: 'Cancel' },
              )}
              confirmButtonText={i18n.translate(
                'wazuh.common.caseManagementDeleteCommentModal.confirmButton',
                { defaultMessage: 'Delete' },
              )}
              buttonColor='danger'
              defaultFocusedButton='confirm'
            >
              {i18n.translate(
                'wazuh.common.caseManagementDeleteCommentModal.body',
                { defaultMessage: 'This action cannot be undone.' },
              )}
            </EuiConfirmModal>
          </EuiOutsideClickDetector>
        </EuiOverlayMask>
      )}

      {/* Header */}
      <EuiFlexItem grow={false}>
        <EuiFlexGroup alignItems='center' gutterSize='s' responsive={false}>
          <EuiFlexItem>
            <EuiFlexGroup alignItems='center' gutterSize='s'>
              <EuiFlexItem grow={false}>
                <EuiTitle size='xs'>
                  <h3>
                    {i18n.translate('wazuh.common.caseManagementTab.title', {
                      defaultMessage: 'Case management',
                    })}
                  </h3>
                </EuiTitle>
              </EuiFlexItem>
              {isStateIndex(document._index) && (
                <EuiFlexItem grow={false}>
                  <StateCaseInfo />
                </EuiFlexItem>
              )}
              {status && (
                <EuiFlexItem grow={false}>
                  <DescribedBadge
                    color={STATUS_BADGE_COLOR[status] ?? 'default'}
                    description={statusOption?.description}
                  >
                    {statusOption?.text ?? status}
                  </DescribedBadge>
                </EuiFlexItem>
              )}
              {isNewCase && (
                <EuiFlexItem grow={false}>
                  <EuiText size='s' color='subdued'>
                    <em>
                      {i18n.translate(
                        'wazuh.common.caseManagementTab.noCaseData',
                        {
                          defaultMessage:
                            'No case data yet. Fill in the form to create one.',
                        },
                      )}
                    </em>
                  </EuiText>
                </EuiFlexItem>
              )}
            </EuiFlexGroup>
          </EuiFlexItem>
          <EuiFlexItem grow={false}>
            <EuiFlexGroup gutterSize='xs' responsive={false}>
              {!showForm && (
                <EuiFlexItem grow={false}>
                  <EuiButtonEmpty
                    size='s'
                    iconType='pencil'
                    onClick={() => setIsEditing(true)}
                    disabled={isSaving || isCleaning}
                  >
                    {i18n.translate(
                      'wazuh.common.caseManagementTab.editButton',
                      { defaultMessage: 'Edit' },
                    )}
                  </EuiButtonEmpty>
                </EuiFlexItem>
              )}
              {!isNewCase && (
                <EuiFlexItem grow={false}>
                  <EuiButtonEmpty
                    size='s'
                    color='danger'
                    iconType='trash'
                    onClick={openCleanModal}
                    disabled={isSaving || isCleaning || isSavingComment}
                    isLoading={isCleaning}
                  >
                    {i18n.translate(
                      'wazuh.common.caseManagementTab.cleanButton',
                      { defaultMessage: 'Clean' },
                    )}
                  </EuiButtonEmpty>
                </EuiFlexItem>
              )}
            </EuiFlexGroup>
          </EuiFlexItem>
        </EuiFlexGroup>
      </EuiFlexItem>

      {!showForm && (
        <EuiFlexItem grow={false}>
          {renderTwoColumnRows([
            ...summaryItems,
            ...shortItems,
            ...metadataItems,
            tagsItem,
          ])}
        </EuiFlexItem>
      )}

      {!showForm ? null : (
        <>
          {metadataItems.length > 0 && (
            <EuiFlexItem grow={false}>
              {renderTwoColumnRows(metadataItems)}
            </EuiFlexItem>
          )}

          {!isNewCase && <EuiSpacer size='s' />}

          {/* Editable fields */}
          <EuiFlexItem>
            <EuiForm component='form'>
              <EuiFormRow
                fullWidth
                label={i18n.translate(
                  'wazuh.common.caseManagementForm.titleLabel',
                  { defaultMessage: 'Title *' },
                )}
                helpText={i18n.translate(
                  'wazuh.common.caseManagementForm.titleHelpText',
                  { defaultMessage: 'Short summary of this case.' },
                )}
              >
                <EuiFieldText
                  fullWidth
                  placeholder={i18n.translate(
                    'wazuh.common.caseManagementForm.titlePlaceholder',
                    { defaultMessage: 'Case title…' },
                  )}
                  value={title}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setTitle(e.target.value)
                  }
                  disabled={isSaving || isCleaning}
                  maxLength={1024}
                  aria-label={i18n.translate(
                    'wazuh.common.caseManagementForm.titleAriaLabel',
                    { defaultMessage: 'Case title' },
                  )}
                />
              </EuiFormRow>

              <EuiSpacer size='m' />

              <EuiFormRow
                fullWidth
                label={i18n.translate(
                  'wazuh.common.caseManagementForm.descriptionLabel',
                  { defaultMessage: 'Description' },
                )}
                helpText={i18n.translate(
                  'wazuh.common.caseManagementForm.descriptionHelpText',
                  { defaultMessage: 'Detailed description of this case.' },
                )}
              >
                <EuiTextArea
                  fullWidth
                  placeholder={i18n.translate(
                    'wazuh.common.caseManagementForm.descriptionPlaceholder',
                    { defaultMessage: 'Describe the case…' },
                  )}
                  value={description}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                    setDescription(e.target.value)
                  }
                  disabled={isSaving || isCleaning}
                  rows={3}
                  resize='vertical'
                  aria-label={i18n.translate(
                    'wazuh.common.caseManagementForm.descriptionAriaLabel',
                    { defaultMessage: 'Case description' },
                  )}
                />
              </EuiFormRow>

              <EuiSpacer size='m' />

              <EuiFlexGroup gutterSize='m'>
                <EuiFlexItem>
                  <EuiFormRow
                    fullWidth
                    label={
                      <>
                        {i18n.translate(
                          'wazuh.common.caseManagementForm.statusLabel',
                          { defaultMessage: 'Status *' },
                        )}
                        <SelectName
                          nameId={fieldIds.statusName}
                          name={i18n.translate(
                            'wazuh.common.caseManagementForm.statusAriaLabel',
                            { defaultMessage: 'Case status' },
                          )}
                          valueId={fieldIds.statusValue}
                          value={statusOption?.text}
                        />
                      </>
                    }
                    helpText={
                      statusOption?.description ??
                      i18n.translate(
                        'wazuh.common.caseManagementForm.statusHelpText',
                        {
                          defaultMessage:
                            'Current lifecycle status of this case.',
                        },
                      )
                    }
                  >
                    {/* the '' option gives keyboard focus a target before a value is set */}
                    <EuiSuperSelect<CaseStatus | ''>
                      fullWidth
                      hasDividers
                      options={toSuperSelectOptions(
                        status
                          ? CASE_STATUS_OPTIONS
                          : [EMPTY_OPTION, ...CASE_STATUS_OPTIONS],
                      )}
                      valueOfSelected={status ?? ''}
                      onChange={value => value && setStatus(value)}
                      disabled={isSaving || isCleaning}
                      aria-labelledby={`${fieldIds.statusName} ${fieldIds.statusValue}`}
                    />
                  </EuiFormRow>
                </EuiFlexItem>
                <EuiFlexItem>
                  <EuiFormRow
                    fullWidth
                    label={
                      <>
                        {i18n.translate(
                          'wazuh.common.caseManagementForm.severityLabel',
                          { defaultMessage: 'Severity *' },
                        )}
                        <SelectName
                          nameId={fieldIds.severityName}
                          name={i18n.translate(
                            'wazuh.common.caseManagementForm.severityAriaLabel',
                            { defaultMessage: 'Case severity' },
                          )}
                          valueId={fieldIds.severityValue}
                          value={optionText(CASE_SEVERITY_OPTIONS, severity)}
                        />
                      </>
                    }
                    helpText={i18n.translate(
                      'wazuh.common.caseManagementForm.severityHelpText',
                      { defaultMessage: 'Impact severity of this case.' },
                    )}
                  >
                    <EuiSuperSelect<CaseSeverity | ''>
                      fullWidth
                      itemClassName='wzCaseSelect__item--compact'
                      options={toSuperSelectOptions(
                        severity
                          ? CASE_SEVERITY_OPTIONS
                          : [EMPTY_OPTION, ...CASE_SEVERITY_OPTIONS],
                      )}
                      valueOfSelected={severity}
                      onChange={value => value && setSeverity(value)}
                      disabled={isSaving || isCleaning}
                      aria-labelledby={`${fieldIds.severityName} ${fieldIds.severityValue}`}
                    />
                  </EuiFormRow>
                </EuiFlexItem>
              </EuiFlexGroup>

              <EuiSpacer size='m' />

              <EuiFlexGroup gutterSize='m'>
                <EuiFlexItem>
                  <EuiFormRow
                    fullWidth
                    label={
                      <>
                        {i18n.translate(
                          'wazuh.common.caseManagementForm.priorityLabel',
                          { defaultMessage: 'Priority' },
                        )}
                        <SelectName
                          nameId={fieldIds.priorityName}
                          name={i18n.translate(
                            'wazuh.common.caseManagementForm.priorityAriaLabel',
                            { defaultMessage: 'Case priority' },
                          )}
                          valueId={fieldIds.priorityValue}
                          value={optionText(CASE_PRIORITY_OPTIONS, priority)}
                        />
                      </>
                    }
                    helpText={i18n.translate(
                      'wazuh.common.caseManagementForm.priorityHelpText',
                      { defaultMessage: 'Triage priority of this case.' },
                    )}
                  >
                    <EuiSuperSelect<CasePriority | ''>
                      fullWidth
                      itemClassName='wzCaseSelect__item--compact'
                      options={toSuperSelectOptions(CASE_PRIORITY_OPTIONS)}
                      valueOfSelected={priority}
                      onChange={setPriority}
                      disabled={isSaving || isCleaning}
                      aria-labelledby={`${fieldIds.priorityName} ${fieldIds.priorityValue}`}
                    />
                  </EuiFormRow>
                </EuiFlexItem>
                <EuiFlexItem>
                  <EuiFormRow
                    fullWidth
                    label={
                      <>
                        <span id={fieldIds.tlpLabel}>
                          {i18n.translate(
                            'wazuh.common.caseManagementForm.tlpLabel',
                            { defaultMessage: 'TLP' },
                          )}
                        </span>
                        <span id={fieldIds.tlpValue} hidden>
                          {tlp}
                        </span>
                      </>
                    }
                    helpText={
                      findOption(CASE_TLP_OPTIONS, tlp)?.description ??
                      i18n.translate(
                        'wazuh.common.caseManagementForm.tlpHelpText',
                        {
                          defaultMessage:
                            'Traffic Light Protocol sharing level.',
                        },
                      )
                    }
                  >
                    <EuiSuperSelect<CaseTLP | ''>
                      fullWidth
                      hasDividers
                      options={toSuperSelectOptions(CASE_TLP_OPTIONS)}
                      valueOfSelected={tlp}
                      onChange={setTlp}
                      disabled={isSaving || isCleaning}
                      aria-labelledby={`${fieldIds.tlpLabel} ${fieldIds.tlpValue}`}
                    />
                  </EuiFormRow>
                </EuiFlexItem>
              </EuiFlexGroup>

              <EuiSpacer size='m' />

              <EuiFormRow
                fullWidth
                label={i18n.translate(
                  'wazuh.common.caseManagementForm.tagsLabel',
                  { defaultMessage: 'Tags' },
                )}
                helpText={i18n.translate(
                  'wazuh.common.caseManagementForm.tagsHelpText',
                  {
                    defaultMessage:
                      'Type a tag name and press Enter to add it.',
                  },
                )}
              >
                <EuiComboBox
                  fullWidth
                  noSuggestions
                  placeholder={i18n.translate(
                    'wazuh.common.caseManagementForm.tagsPlaceholder',
                    { defaultMessage: 'Add tags…' },
                  )}
                  selectedOptions={tags}
                  onCreateOption={handleTagCreate}
                  onChange={setTags}
                  isDisabled={isSaving || isCleaning}
                  aria-label={i18n.translate(
                    'wazuh.common.caseManagementForm.tagsAriaLabel',
                    { defaultMessage: 'Case tags' },
                  )}
                />
              </EuiFormRow>

              <EuiSpacer size='l' />

              <EuiFlexGroup gutterSize='s' justifyContent='flexEnd'>
                <EuiFlexItem grow={false}>
                  <EuiButtonEmpty
                    onClick={() => {
                      handleReset();
                      stopEditingComment();
                      setIsEditing(false);
                    }}
                    disabled={isSaving || isCleaning}
                    size='s'
                  >
                    {i18n.translate(
                      'wazuh.common.caseManagementForm.cancelButton',
                      { defaultMessage: 'Cancel' },
                    )}
                  </EuiButtonEmpty>
                </EuiFlexItem>
                <EuiFlexItem grow={false}>
                  <EuiButtonEmpty
                    onClick={() => {
                      handleReset();
                      stopEditingComment();
                    }}
                    disabled={isSaving || isCleaning || !isDirty}
                    size='s'
                  >
                    {i18n.translate(
                      'wazuh.common.caseManagementForm.resetButton',
                      { defaultMessage: 'Reset' },
                    )}
                  </EuiButtonEmpty>
                </EuiFlexItem>
                <EuiFlexItem grow={false}>
                  <EuiButton
                    fill
                    size='s'
                    onClick={handleSave}
                    isLoading={isSaving}
                    disabled={
                      !status ||
                      !title.trim() ||
                      !severity ||
                      (!isNewCase && !isDirty) ||
                      isCleaning ||
                      isSavingComment ||
                      // Confirm or cancel the open inline comment edit first:
                      // a form save closes the editor and would silently
                      // discard its draft.
                      editingCommentKey !== undefined
                    }
                  >
                    {isNewCase
                      ? i18n.translate(
                          'wazuh.common.caseManagementForm.createButton',
                          { defaultMessage: 'Create case' },
                        )
                      : i18n.translate(
                          'wazuh.common.caseManagementForm.updateButton',
                          { defaultMessage: 'Update case' },
                        )}
                  </EuiButton>
                </EuiFlexItem>
              </EuiFlexGroup>
            </EuiForm>
          </EuiFlexItem>
        </>
      )}

      {/* Comments live outside the form: they are added and edited with
          their own immediate submit, in read and edit mode alike. */}
      {!isNewCase && (
        <EuiFlexItem grow={false}>
          {renderCommentsThread()}
          <EuiSpacer size='s' />
          <EuiFormRow
            fullWidth
            label={i18n.translate(
              'wazuh.common.caseManagementComment.newCommentLabel',
              { defaultMessage: 'New comment' },
            )}
            helpText={
              commentLimitReached
                ? i18n.translate(
                    'wazuh.common.caseManagementComment.limitReached',
                    {
                      defaultMessage: 'Comment limit reached ({max}).',
                      values: { max: MAX_CASE_COMMENTS },
                    },
                  )
                : i18n.translate(
                    'wazuh.common.caseManagementComment.helpText',
                    {
                      defaultMessage:
                        'The comment is added with your username.',
                    },
                  )
            }
          >
            <EuiTextArea
              fullWidth
              placeholder={i18n.translate(
                'wazuh.common.caseManagementComment.placeholder',
                { defaultMessage: 'Write a comment…' },
              )}
              value={newComment}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                setNewComment(e.target.value)
              }
              disabled={
                isSaving || isCleaning || isSavingComment || commentLimitReached
              }
              rows={3}
              resize='vertical'
              aria-label={i18n.translate(
                'wazuh.common.caseManagementComment.ariaLabel',
                { defaultMessage: 'New case comment' },
              )}
            />
          </EuiFormRow>
          <EuiSpacer size='s' />
          <EuiFlexGroup
            gutterSize='s'
            justifyContent='flexEnd'
            responsive={false}
          >
            <EuiFlexItem grow={false}>
              <EuiButton
                size='s'
                onClick={handleCommentAdd}
                isLoading={isSavingComment}
                disabled={
                  !newComment.trim() ||
                  commentLimitReached ||
                  isSaving ||
                  isCleaning
                }
              >
                {i18n.translate(
                  'wazuh.common.caseManagementComment.addButton',
                  { defaultMessage: 'Add comment' },
                )}
              </EuiButton>
            </EuiFlexItem>
          </EuiFlexGroup>
        </EuiFlexItem>
      )}
    </EuiFlexGroup>
  );
};
