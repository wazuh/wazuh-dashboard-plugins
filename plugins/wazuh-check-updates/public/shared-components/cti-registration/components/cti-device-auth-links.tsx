import React from 'react';
import { FormattedMessage } from '@osd/i18n/react';
import {
  EuiButtonEmpty,
  EuiCode,
  EuiCopy,
  EuiFlexGroup,
  EuiFlexItem,
  EuiLink,
  EuiSpacer,
  EuiText,
  EuiTitle,
} from '@elastic/eui';
import { CtiDeviceAuthorization } from '../types';

type Props = {
  deviceAuth: CtiDeviceAuthorization;
};

export const CtiDeviceAuthLinks: React.FC<Props> = ({ deviceAuth }) => (
  <>
    <EuiTitle size='xs'>
      <h3>
        <FormattedMessage
          id='wazuhCheckUpdates.ctiRegistration.deviceAuthTitle'
          defaultMessage='Your user code and registration link'
        />
      </h3>
    </EuiTitle>
    <EuiSpacer size='s' />
    <EuiText size='s'>
      <FormattedMessage
        id='wazuhCheckUpdates.ctiRegistration.userCodeLabel'
        defaultMessage='User code:'
      />
    </EuiText>
    <EuiSpacer size='xs' />
    <EuiFlexGroup alignItems='center' gutterSize='s' responsive={false} wrap>
      <EuiFlexItem grow={false}>
        <EuiCode
          className='ctiDeviceUserCode'
          data-test-subj='ctiDeviceUserCode'
        >
          {deviceAuth.user_code}
        </EuiCode>
      </EuiFlexItem>
      <EuiFlexItem grow={false}>
        <EuiCopy textToCopy={deviceAuth.user_code}>
          {(copy: () => void) => (
            <EuiButtonEmpty
              size='xs'
              iconType='copyClipboard'
              onClick={copy}
              data-test-subj='ctiCopyUserCode'
            >
              <FormattedMessage
                id='wazuhCheckUpdates.ctiRegistration.copyUserCode'
                defaultMessage='Copy user code'
              />
            </EuiButtonEmpty>
          )}
        </EuiCopy>
      </EuiFlexItem>
    </EuiFlexGroup>
    {/* Empty when the console answered with no https link: show none. */}
    {deviceAuth.verification_uri_complete ? (
      <>
        <EuiSpacer size='m' />
        <EuiText size='s'>
          <FormattedMessage
            id='wazuhCheckUpdates.ctiRegistration.verificationLinkLabel'
            defaultMessage='Registration link:'
          />{' '}
          <EuiLink
            className='eui-textBreakWord'
            href={deviceAuth.verification_uri_complete}
            target='_blank'
            rel='noopener noreferrer'
            data-test-subj='ctiDeviceVerificationLink'
          >
            {deviceAuth.verification_uri}
          </EuiLink>
        </EuiText>
        <EuiSpacer size='s' />
        <EuiCopy textToCopy={deviceAuth.verification_uri_complete}>
          {(copy: () => void) => (
            <EuiButtonEmpty
              size='xs'
              iconType='copyClipboard'
              onClick={copy}
              data-test-subj='ctiCopyVerificationUrl'
            >
              <FormattedMessage
                id='wazuhCheckUpdates.ctiRegistration.copyActivationUrl'
                defaultMessage='Copy registration link'
              />
            </EuiButtonEmpty>
          )}
        </EuiCopy>
      </>
    ) : null}
  </>
);
