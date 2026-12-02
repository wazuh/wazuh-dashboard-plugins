import React from 'react';
import { EuiCallOut, EuiCode, EuiLink } from '@elastic/eui';
import { FormattedMessage } from '@osd/i18n/react';
import { RPM_LOCAL_KEY_FILE } from '../../services/register-agent-os-commands-services';

interface ILocalPackageCalloutProps {
  packageName: string;
  urlPackage: string;
  /* Signing key the command imports from a file next to the package. */
  keyUrl?: string;
}

const ExternalLink = ({ href }: { href: string }) => (
  <EuiLink href={href} target='_blank' rel='noopener noreferrer' external>
    {href}
  </EuiLink>
);

/* Shown with the command for a package already on the endpoint: names the files
to copy and where to download them on a computer with Internet access. */
export default function LocalPackageCallout({
  packageName,
  urlPackage,
  keyUrl,
}: ILocalPackageCalloutProps) {
  return (
    <EuiCallOut
      color='primary'
      iconType='iInCircle'
      size='s'
      data-test-subj='registerAgentLocalPackageHelp'
    >
      <p>
        {keyUrl ? (
          <FormattedMessage
            id='wazuh.endpointsSummary.installCommandOptions.localPackageWithKeyHelp'
            defaultMessage='Copy {packageName} and its signing key {keyName} to the endpoint and run the command in the folder that holds them. To get them, download them on a computer with Internet access: {packageLink} and {keyLink}.'
            values={{
              packageName: <EuiCode>{packageName}</EuiCode>,
              keyName: <EuiCode>{RPM_LOCAL_KEY_FILE}</EuiCode>,
              packageLink: <ExternalLink href={urlPackage} />,
              keyLink: <ExternalLink href={keyUrl} />,
            }}
          />
        ) : (
          <FormattedMessage
            id='wazuh.endpointsSummary.installCommandOptions.localPackageHelp'
            defaultMessage='Copy {packageName} to the endpoint and run the command in the folder that holds it. To get the package, download it on a computer with Internet access: {packageLink}.'
            values={{
              packageName: <EuiCode>{packageName}</EuiCode>,
              packageLink: <ExternalLink href={urlPackage} />,
            }}
          />
        )}
      </p>
    </EuiCallOut>
  );
}
