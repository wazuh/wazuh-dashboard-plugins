import React from 'react';
import { EuiCallOut, EuiSpacer } from '@elastic/eui';
import { i18n } from '@osd/i18n';
import { FormattedMessage } from '@osd/i18n/react';
import {
  RulesetManagementLink,
  useRulesetManagementApplication,
} from '../../../../../components/common/ruleset-management/ruleset-management-link';

/**
 * Height, in pixels, that the warning and its spacer take from the editor, so the page doesn't
 * scroll. It covers the text wrapped to two lines.
 */
export const UNCLASSIFIED_EVENTS_WARNING_HEIGHT = 72;

/** Whether the file collects a log. Comments don't count: the default file has an example. */
export const hasLocalfileBlock = (content: string): boolean =>
  /<localfile[\s>]/.test(content.replace(/<!--[\s\S]*?-->/g, ''));

/**
 * The engine drops the lines no integration decoder recognizes while "Index unclassified events"
 * is off, and nothing else tells the user.
 */
export const UnclassifiedEventsWarning = () => {
  const application = useRulesetManagementApplication();

  return (
    <>
      <EuiCallOut
        size='s'
        color='warning'
        iconType='alert'
        data-test-subj='wzGroupsEditorUnclassifiedEventsWarning'
        title={
          <FormattedMessage
            id='wazuh.endpointGroups.editor.unclassifiedEventsWarning.text'
            defaultMessage="Log lines that no integration decoder recognizes, such as your own applications' logs, are dropped and can't be recovered while Index unclassified events is off. Turn it on for the Standard space in {rulesetManagement}, or enable or create an integration that decodes them."
            values={{
              rulesetManagement: application ? (
                <RulesetManagementLink application={application} newTab />
              ) : (
                i18n.translate(
                  'wazuh.endpointGroups.editor.unclassifiedEventsWarning.rulesetManagement',
                  { defaultMessage: 'Ruleset management > Overview' },
                )
              ),
            }}
          />
        }
      />
      <EuiSpacer size='s' />
    </>
  );
};
