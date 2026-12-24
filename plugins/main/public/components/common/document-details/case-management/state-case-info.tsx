/*
 * Wazuh app - Info popover about the case of a state document
 * Copyright (C) 2015-2025 Wazuh, Inc.
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * Find more information about this on the LICENSE file.
 */

import React, { useState } from 'react';
import { i18n } from '@osd/i18n';
import {
  EuiButtonIcon,
  EuiPopover,
  EuiPopoverTitle,
  EuiText,
  EuiToolTip,
} from '@elastic/eui';

/** FIM, SCA, IT Hygiene and vulnerability inventory documents. */
export const isStateIndex = (index: string) => /^wazuh-states-/i.test(index);

/** Tells that the case lives in the document and when it is lost. */
export const StateCaseInfo = () => {
  const [isOpen, setIsOpen] = useState(false);
  const label = i18n.translate('wazuh.common.stateCaseInfo.buttonLabel', {
    defaultMessage: 'About this case',
  });

  return (
    <EuiPopover
      isOpen={isOpen}
      closePopover={() => setIsOpen(false)}
      anchorPosition='downLeft'
      button={
        <EuiToolTip content={label}>
          <EuiButtonIcon
            iconType='iInCircle'
            aria-label={label}
            data-test-subj='stateCaseInfoButton'
            onClick={() => setIsOpen(open => !open)}
          />
        </EuiToolTip>
      }
    >
      <EuiPopoverTitle>{label}</EuiPopoverTitle>
      <EuiText
        size='s'
        style={{ maxWidth: 420 }}
        data-test-subj='stateCaseInfo'
      >
        <p>
          {i18n.translate('wazuh.common.stateCaseInfo.intro', {
            defaultMessage:
              'The case is saved in this document. It is kept when the document is updated, and it is deleted together with the document, for example when:',
          })}
        </p>
        <ul>
          <li>
            {i18n.translate('wazuh.common.stateCaseInfo.itemRemoved', {
              defaultMessage:
                'The item no longer exists on the endpoint, for example a file is deleted, a package is removed or a vulnerability is fixed.',
            })}
          </li>
          <li>
            {i18n.translate('wazuh.common.stateCaseInfo.moduleDisabled', {
              defaultMessage:
                'The module that reports it is disabled, or the agent is removed.',
            })}
          </li>
          <li>
            {i18n.translate('wazuh.common.stateCaseInfo.dataRebuilt', {
              defaultMessage: 'The data of the agent is rebuilt from scratch.',
            })}
          </li>
        </ul>
      </EuiText>
    </EuiPopover>
  );
};
