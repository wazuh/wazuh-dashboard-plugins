import React, { Fragment } from 'react';
import {
  EuiButton,
  EuiFlexGroup,
  EuiFlexItem,
  EuiHorizontalRule,
  EuiLink,
  EuiPanel,
  EuiText,
} from '@elastic/eui';
import { i18n } from '@osd/i18n';
import { FormattedMessage } from '@osd/i18n/react';
import { OPERATING_SYSTEMS_OPTIONS } from '../../../utils/register-agent-data';
import './os-card.scss';
import { webDocumentationLink } from '../../../../../../../common/services/web_documentation';

interface Props {
  onChange: (event: { target: { value: string } }) => void;
  value?: string;
}

/* One row per operating system, with a button per package. */
export const OsCard = ({ onChange, value }: Props) => (
  <div data-testid='os-card'>
    <EuiPanel hasBorder hasShadow={false} paddingSize='none'>
      {OPERATING_SYSTEMS_OPTIONS.map((os, index) => (
        <Fragment key={os.title}>
          {index > 0 ? <EuiHorizontalRule margin='none' /> : null}
          <EuiFlexGroup
            className='osCardRow'
            gutterSize='m'
            alignItems='center'
            responsive={false}
          >
            <EuiFlexItem grow={false} className='osCardName'>
              <EuiFlexGroup
                gutterSize='s'
                alignItems='center'
                responsive={false}
              >
                <EuiFlexItem grow={false}>
                  <img className='osCardIcon' src={os.icon} alt='' />
                </EuiFlexItem>
                <EuiFlexItem grow={false}>
                  <strong data-testid='card-title'>{os.label}</strong>
                </EuiFlexItem>
              </EuiFlexGroup>
            </EuiFlexItem>
            <EuiFlexItem>
              <EuiFlexGroup gutterSize='s' responsive={false} wrap>
                {os.architecture.map(architecture => (
                  <EuiFlexItem grow={false} key={architecture}>
                    <EuiButton
                      size='s'
                      minWidth={0}
                      color={value === architecture ? 'primary' : 'text'}
                      aria-pressed={value === architecture}
                      onClick={() =>
                        onChange({ target: { value: architecture } })
                      }
                    >
                      {architecture}
                    </EuiButton>
                  </EuiFlexItem>
                ))}
              </EuiFlexGroup>
            </EuiFlexItem>
          </EuiFlexGroup>
        </Fragment>
      ))}
    </EuiPanel>
    <EuiText size='s' color='subdued' className='cardsNote'>
      <p>
        <FormattedMessage
          id='wazuh.endpointsSummary.osCard.supportedSystems'
          defaultMessage='For the operating system versions each package supports, see {supportedSystemsLink}.'
          values={{
            supportedSystemsLink: (
              <EuiLink
                target='_blank'
                external
                href={webDocumentationLink(
                  'user-manual/agent/agent-enrollment/requirements.html#supported-operating-systems',
                )}
                rel='noopener noreferrer'
              >
                {i18n.translate(
                  'wazuh.endpointsSummary.osCard.supportedSystemsLink',
                  { defaultMessage: 'Supported operating systems' },
                )}
              </EuiLink>
            ),
          }}
        />
      </p>
    </EuiText>
  </div>
);
