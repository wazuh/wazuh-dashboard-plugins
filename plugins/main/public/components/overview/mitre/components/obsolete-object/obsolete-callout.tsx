import React from 'react';
import { i18n } from '@osd/i18n';
import { FormattedMessage } from '@osd/i18n/react';
import { EuiCallOut, EuiLink, EuiLoadingContent, EuiText } from '@elastic/eui';
import { useAsyncActionRunOnStart } from '../../../../common/hooks/use_async_action_run_on_start';
import {
  fetchReplacement,
  getObsoleteStatus,
  getResourceOfStixId,
  isRevoked,
  MitreObsoleteFields,
  MitreReplacement,
} from '../../lib/obsolete-objects';

export type ReplacementItem = {
  external_id: string;
  name: string;
  [key: string]: unknown;
};

type ObsoleteCalloutProps = {
  item?: MitreObsoleteFields | null;
  onSelectReplacement: (replacement: MitreReplacement<ReplacementItem>) => void;
};

/**
 * Warns that a MITRE ATT&CK object is deprecated or revoked and, for a revoked one, links the
 * object that replaces it. Renders nothing for a current object.
 */
export const ObsoleteCallout = ({
  item,
  onSelectReplacement,
}: ObsoleteCalloutProps) => {
  const status = getObsoleteStatus(item);
  const replacement = useAsyncActionRunOnStart<
    MitreReplacement<ReplacementItem> | undefined
  >(fetchReplacement, [isRevoked(item) ? item?.revoked_by : undefined]);
  // Names the kind of object in the message; `other` covers an unknown one
  const type = getResourceOfStixId(item?.id) ?? 'other';

  if (status === 'deprecated') {
    return (
      <EuiCallOut
        color='warning'
        iconType='alert'
        size='s'
        data-test-subj='mitreObsoleteCallout-deprecated'
        title={i18n.translate(
          'wazuh.mitreAttack.obsoleteObject.callout.deprecated',
          {
            defaultMessage:
              'This {type, select, techniques {technique} tactics {tactic} mitigations {mitigation} groups {group} software {software} other {object}} is deprecated in MITRE ATT&CK. It is no longer maintained and has no replacement.',
            values: { type },
          },
        )}
      />
    );
  }

  if (status !== 'revoked') {
    return null;
  }

  let content;
  if (replacement.running) {
    content = <EuiLoadingContent lines={1} />;
  } else if (replacement.data) {
    const { item: replacementItem } = replacement.data;
    content = (
      <EuiText size='s'>
        <FormattedMessage
          id='wazuh.mitreAttack.obsoleteObject.callout.replacedBy'
          defaultMessage='Replaced by {replacement}'
          values={{
            replacement: (
              <EuiLink
                data-test-subj='mitreObsoleteCalloutReplacementLink'
                onClick={() => onSelectReplacement(replacement.data!)}
              >
                <strong>{replacementItem.external_id}</strong>{' '}
                {replacementItem.name}
              </EuiLink>
            ),
          }}
        />
      </EuiText>
    );
  } else {
    content = (
      <EuiText size='s' color='subdued'>
        {i18n.translate(
          'wazuh.mitreAttack.obsoleteObject.callout.replacementError',
          {
            defaultMessage: 'The object that replaces it could not be loaded.',
          },
        )}
      </EuiText>
    );
  }

  return (
    <EuiCallOut
      color='warning'
      iconType='alert'
      size='s'
      data-test-subj='mitreObsoleteCallout-revoked'
      title={i18n.translate(
        'wazuh.mitreAttack.obsoleteObject.callout.revoked',
        {
          defaultMessage:
            'This {type, select, techniques {technique} tactics {tactic} mitigations {mitigation} groups {group} software {software} other {object}} is revoked in MITRE ATT&CK.',
          values: { type },
        },
      )}
    >
      {content}
    </EuiCallOut>
  );
};
