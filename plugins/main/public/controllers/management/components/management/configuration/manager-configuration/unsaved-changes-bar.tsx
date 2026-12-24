import React, { useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { i18n } from '@osd/i18n';
import {
  EuiBottomBar,
  EuiButtonEmpty,
  EuiFlexGroup,
  EuiFlexItem,
} from '@elastic/eui';
import { WzButtonPermissions } from '../../../../../../components/common/permissions/button';

interface UnsavedChangesBarProps {
  node: string;
  /** Why the changes can't be saved yet. */
  problem?: string;
  isSaving: boolean;
  onReset: () => void;
  onSave: () => void;
}

/** Bar with the actions for the pending changes, always in sight. */
export const UnsavedChangesBar = ({
  node,
  problem,
  isSaving,
  onReset,
  onSave,
}: UnsavedChangesBarProps) => {
  const [host, setHost] = useState<HTMLElement | null>(null);

  useLayoutEffect(() => {
    setHost(document.getElementById('app-wrapper') ?? document.body);
  }, []);

  if (!host) {
    return null;
  }

  return createPortal(
    <EuiBottomBar
      position='sticky'
      data-test-subj='managerConfiguration-bottomBar'
    >
      <EuiFlexGroup alignItems='center' responsive={false} gutterSize='s'>
        <EuiFlexItem>
          <p aria-live='polite'>
            {problem ??
              i18n.translate('wazuh.configuration.unsavedChangesBar.message', {
                defaultMessage: 'You have unsaved changes',
              })}
          </p>
        </EuiFlexItem>
        <EuiFlexItem grow={false}>
          <EuiButtonEmpty
            color='ghost'
            size='s'
            iconType='editorUndo'
            isDisabled={isSaving}
            onClick={onReset}
          >
            {i18n.translate('wazuh.configuration.unsavedChangesBar.reset', {
              defaultMessage: 'Reset changes',
            })}
          </EuiButtonEmpty>
        </EuiFlexItem>
        <EuiFlexItem grow={false}>
          <WzButtonPermissions
            permissions={[
              { action: 'cluster:update_config', resource: `node:id:${node}` },
            ]}
            color='secondary'
            fill
            size='s'
            iconType='check'
            isLoading={isSaving}
            isDisabled={isSaving || Boolean(problem)}
            onClick={onSave}
          >
            {i18n.translate('wazuh.configuration.unsavedChangesBar.save', {
              defaultMessage: 'Save changes',
            })}
          </WzButtonPermissions>
        </EuiFlexItem>
      </EuiFlexGroup>
    </EuiBottomBar>,
    host,
  );
};
