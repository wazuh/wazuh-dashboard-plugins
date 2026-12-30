import React from 'react';
import { i18n } from '@osd/i18n';
import { FormattedMessage } from '@osd/i18n/react';
import { EuiCodeEditor, EuiSpacer, EuiText } from '@elastic/eui';
import 'brace/theme/textmate';
import 'brace/mode/yaml';
import { toEditorAnnotations, type EditorIssue } from '../utils/editor-issues';

const EDITOR_OPTIONS = {
  fontSize: '14px',
  behavioursEnabled: false,
  showPrintMargin: false,
  // The content is validated on the main thread: the editor worker is not
  // needed and cannot be loaded on every platform.
  useWorker: false,
};

interface YamlEditorProps {
  node: string;
  value: string;
  issue: false | EditorIssue;
  isReadOnly: boolean;
  onChange: (value: string) => void;
}

/** The manager configuration file as text. */
export const YamlEditor = ({
  node,
  value,
  issue,
  isReadOnly,
  onChange,
}: YamlEditorProps) => (
  <>
    <EuiText size='s' color='subdued'>
      <p>
        <FormattedMessage
          id='wazuh.configuration.yamlEditor.description'
          defaultMessage='{fileName} of {node}. The comments and the format are saved as you write them.'
          values={{
            fileName: <strong>wazuh-manager.yml</strong>,
            node: <strong>{node}</strong>,
          }}
        />
      </p>
    </EuiText>
    <EuiSpacer size='s' />
    <EuiCodeEditor
      theme='textmate'
      mode='yaml'
      width='100%'
      height='calc(100vh - 340px)'
      value={value}
      wrapEnabled
      tabSize={2}
      isReadOnly={isReadOnly}
      setOptions={{
        ...EDITOR_OPTIONS,
        // `isReadOnly` sets these options, but doesn't take them back when the
        // editor can be used again, such as after a save.
        readOnly: isReadOnly,
        highlightActiveLine: !isReadOnly,
        highlightGutterLine: !isReadOnly,
      }}
      annotations={toEditorAnnotations(issue)}
      onChange={onChange}
      aria-label={i18n.translate('wazuh.configuration.yamlEditor.ariaLabel', {
        defaultMessage: 'Configuration file in YAML',
      })}
      data-test-subj='managerConfiguration-yamlEditor'
    />
  </>
);
