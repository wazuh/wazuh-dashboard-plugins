import {
  EuiCodeBlock,
  EuiCopy,
  EuiIcon,
  EuiSpacer,
  EuiText,
} from '@elastic/eui';
import React, { Fragment, useEffect, useState } from 'react';
import { i18n } from '@osd/i18n';
import { tOperatingSystem } from '../../core/config/os-commands-definitions';
import { obfuscateEnrollmentTokenInCommand } from '../../services/enrollment-token-command-service';

interface ICommandSectionProps {
  commandText: string;
  showCommand: boolean;
  onCopy: () => void;
  os?: tOperatingSystem['name'];
  enrollmentToken?: string;
  /* The secret is obfuscated until the operator asks to see it. */
  showSecret?: boolean;
}

export default function CommandOutput(props: ICommandSectionProps) {
  const {
    commandText,
    showCommand,
    onCopy,
    enrollmentToken,
    showSecret = false,
  } = props;

  const onHandleCopy = (command: any) => {
    onCopy && onCopy();
    return command; // the return is needed to avoid a bug in EuiCopy
  };

  const [commandToShow, setCommandToShow] = useState(commandText);

  /* The enrollment token authenticates the agent, so it is not rendered in the
  clear until the operator asks for it. */
  useEffect(() => {
    setCommandToShow(
      commandText && enrollmentToken && !showSecret
        ? obfuscateEnrollmentTokenInCommand(commandText)
        : commandText,
    );
  }, [enrollmentToken, commandText, showSecret]);

  return (
    <Fragment>
      <EuiSpacer />
      <EuiText>
        <div
          className='copy-codeblock-wrapper'
          style={{
            wordBreak: 'break-word',
          }}
        >
          <EuiCodeBlock
            style={{
              zIndex: '100',
              wordWrap: 'break-word',
            }}
            language='tsx'
          >
            {showCommand ? commandToShow : ''}
          </EuiCodeBlock>
          {showCommand && (
            <EuiCopy textToCopy={commandText}>
              {copy => (
                <div
                  className='copy-overlay'
                  onClick={() => onHandleCopy(copy())}
                >
                  <p>
                    <EuiIcon type='copy' />{' '}
                    {i18n.translate(
                      'wazuh.endpointsSummary.commandOutput.copyCommand',
                      { defaultMessage: 'Copy command' },
                    )}
                  </p>
                </div>
              )}
            </EuiCopy>
          )}
        </div>
        <EuiSpacer size='s' />
      </EuiText>
    </Fragment>
  );
}
