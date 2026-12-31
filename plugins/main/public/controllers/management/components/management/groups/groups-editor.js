/*
 * Wazuh app - React component for registering agents.
 * Copyright (C) 2015-2022 Wazuh, Inc.
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * Find more information about this on the LICENSE file.
 */
import React, { Component, Fragment } from 'react';
import { debounce } from 'lodash';
import { FormattedMessage } from '@osd/i18n/react';
import { i18n } from '@osd/i18n';

import { connect } from 'react-redux';
import {
  cleanFileContent,
  updateFileEditorHasChanges,
} from '../../../../../redux/actions/groupsActions';
import validateConfigAfterSent from './utils/valid-configuration';

// Eui components
import {
  EuiPage,
  EuiSpacer,
  EuiFlexGroup,
  EuiFlexItem,
  EuiTitle,
  EuiToolTip,
  EuiButtonIcon,
  EuiCodeEditor,
  EuiConfirmModal,
  EuiPanel,
  EuiCodeBlock,
  EuiOverlayMask,
} from '@elastic/eui';

import GroupsHandler from './utils/groups-handler';

import { getToasts } from '../../../../../kibana-services';
import { readXMLError } from '../configuration/utils/xml';
import {
  toXMLErrorAnnotations,
  XML_VALIDATION_DELAY_MS,
} from '../configuration/utils/xml-manager';
import { WzButtonPermissions } from '../../../../../components/common/permissions/button';
import { WzOverlayMask } from '../../../../../components/common/util';
import { ButtonAboutCentralizedConfiguration } from './button-about-centralized-configuration';
import {
  RemoteCommandsWarning,
  REMOTE_COMMANDS_WARNING_HEIGHT,
} from './remote-commands-warning';
import {
  hasLocalfileBlock,
  UnclassifiedEventsWarning,
  UNCLASSIFIED_EVENTS_WARNING_HEIGHT,
} from './unclassified-events-warning';
import { isIndexUnclassifiedEventsOn } from '../../../../../components/common/welcome/home-overview/services/security-analytics.service';
import 'brace/theme/textmate';
import 'brace/mode/xml';
import 'brace/snippets/xml';
import 'brace/ext/language_tools';
import 'brace/ext/searchbox';
import { UI_LOGGER_LEVELS } from '../../../../../../common/constants';
import { UI_ERROR_SEVERITIES } from '../../../../../react-services/error-orchestrator/types';
import { getErrorOrchestrator } from '../../../../../react-services/common-services';

class WzGroupsEditor extends Component {
  _isMounted = false;
  constructor(props) {
    super(props);
    this.codeEditorOptions = {
      fontSize: '14px',
      enableBasicAutocompletion: true,
      enableSnippets: true,
      enableLiveAutocompletion: true,
      behavioursEnabled: false,
      // The format is checked on the main thread (see readXMLError): the
      // editor worker is not needed and cannot be loaded on every platform.
      useWorker: false,
    };
    this.groupsHandler = GroupsHandler;
    const { fileContent } = this.props.state;

    const { name, content, isEditable, groupName } = fileContent;

    this.state = {
      error: false,
      isSaving: false,
      content,
      name,
      isModalVisible: false,
      hasChanges: false,
      isEditable,
      initContent: content,
      groupName: groupName,
      // Checked right away so a broken file shows its error when it opens.
      xmlIssue: readXMLError(content),
      dropsUnclassifiedEvents: false,
    };
    // Parsing a large file on every keystroke blocks typing: check it once
    // the changes pause. Save checks the current content again.
    this.validateContentDebounced = debounce(
      () => this.setState({ xmlIssue: readXMLError(this.state.content) }),
      XML_VALIDATION_DELAY_MS,
    );
  }

  onContentChange = content => {
    this.setState({ content });
    this.validateContentDebounced();
  };

  updateHeight = () => {
    this.height = window.innerHeight - 275; //eslint-disable-line
    this.forceUpdate();
  };

  componentDidUpdate(prevProps, prevState) {
    if (prevState.content !== this.state.content) {
      this.setState({
        hasChanges: this.state.content !== this.state.initContent,
      });
    }
    if (prevState.hasChanges !== this.state.hasChanges) {
      this.props.updateFileEditorHasChanges(this.state.hasChanges);
    }
  }

  componentWillUnmount() {
    // When the component is going to be unmounted its info is clear
    this._isMounted = false;
    this.props.updateFileEditorHasChanges(false);
    this.validateContentDebounced.cancel();
    window.removeEventListener('resize', this.updateHeight); //eslint-disable-line
    window.removeEventListener('focus', this.onWindowFocus);
  }

  componentDidMount() {
    this._isMounted = true;
    this.height = window.innerHeight - 275; //eslint-disable-line
    window.addEventListener('resize', this.updateHeight); //eslint-disable-line
    this.forceUpdate();
    if (this.state.isEditable) {
      this.checkUnclassifiedEvents();
      // The warning links to the setting in another tab: read it again on return.
      window.addEventListener('focus', this.onWindowFocus);
    }
  }

  onWindowFocus = () => {
    // With an expired session any request reloads the page: never risk unsaved edits.
    if (this.state.content === this.state.initContent) {
      this.checkUnclassifiedEvents();
    }
  };

  checkUnclassifiedEvents = async () => {
    // Warn too when the setting can't be read, such as without permissions.
    const isIndexed = await isIndexUnclassifiedEventsOn().catch(() => false);
    if (this._isMounted) {
      this.setState({ dropsUnclassifiedEvents: !isIndexed });
    }
  };

  /**
   * Save the new content
   * @param {String} name
   */
  async save(name) {
    if (!this._isMounted) {
      return;
    }
    // The pending check may still reflect older content: never send
    // content that is not well-formed.
    this.validateContentDebounced.cancel();
    const xmlIssue = readXMLError(this.state.content);
    if (xmlIssue) {
      this.setState({ xmlIssue });
      return;
    }
    try {
      const { content, groupName } = this.state;
      this.setState({ isSaving: true, error: false, xmlIssue });
      let saver = this.groupsHandler.sendGroupConfiguration;
      await saver(name, groupName, content);
      await validateConfigAfterSent();
      this.setState(state => ({
        isSaving: false,
        initContent: content,
        hasChanges: state.content !== content,
      }));
      this.checkUnclassifiedEvents();
      const textSuccess = i18n.translate(
        'wazuh.endpointGroups.editor.saveSuccessText',
        { defaultMessage: 'File successfully edited' },
      );
      this.showToast(
        'success',
        i18n.translate('wazuh.endpointGroups.editor.saveSuccessTitle', {
          defaultMessage: 'Success',
        }),
        textSuccess,
        3000,
      );
    } catch (error) {
      const options = {
        context: `${WzGroupsEditor.name}.save`,
        level: UI_LOGGER_LEVELS.ERROR,
        severity: UI_ERROR_SEVERITIES.BUSINESS,
        error: {
          error: error,
          message: error.message || error,
          title: i18n.translate('wazuh.endpointGroups.editor.saveErrorTitle', {
            defaultMessage: 'Error found saving the file.',
          }),
        },
      };
      getErrorOrchestrator().handleError(options);
      this.setState({ error, isSaving: false });
    }
  }

  showToast = (color, title, text, time) => {
    getToasts().add({
      color: color,
      title: title,
      text: text,
      toastLifeTimeMs: time,
    });
  };

  render() {
    const { name, content, isEditable, groupName, xmlIssue } = this.state;

    const xmlError = xmlIssue && xmlIssue.message;
    const showUnclassifiedEventsWarning =
      this.state.dropsUnclassifiedEvents && hasLocalfileBlock(content);
    const saveButton = (
      <WzButtonPermissions
        permissions={[
          { action: 'group:update_config', resource: `group:id:${groupName}` },
        ]}
        fill
        iconType={isEditable && xmlError ? 'alert' : 'save'}
        isLoading={this.state.isSaving}
        isDisabled={name.length <= 4 || (isEditable && xmlError ? true : false)}
        onClick={() => this.save(name)}
      >
        {isEditable && xmlError
          ? i18n.translate('wazuh.endpointGroups.editor.xmlFormatError', {
              defaultMessage: 'XML format error',
            })
          : i18n.translate('wazuh.endpointGroups.editor.saveButton', {
              defaultMessage: 'Save',
            })}
      </WzButtonPermissions>
    );

    const closeModal = () => this.setState({ isModalVisible: false });
    const showModal = () => this.setState({ isModalVisible: true });

    let modal;
    if (this.state.isModalVisible) {
      modal = (
        <EuiOverlayMask>
          <EuiConfirmModal
            title={i18n.translate(
              'wazuh.endpointGroups.editor.unsavedChangesModalTitle',
              { defaultMessage: 'Unsubmitted changes' },
            )}
            onConfirm={() => {
              closeModal();
              this.props.cleanFileContent();
            }}
            onCancel={closeModal}
            cancelButtonText={i18n.translate(
              'wazuh.endpointGroups.editor.unsavedChangesModalCancel',
              { defaultMessage: "No, don't do it" },
            )}
            confirmButtonText={i18n.translate(
              'wazuh.endpointGroups.editor.unsavedChangesModalConfirm',
              { defaultMessage: 'Yes, do it' },
            )}
          >
            <p style={{ textAlign: 'center' }}>
              {i18n.translate(
                'wazuh.endpointGroups.editor.unsavedChangesModalBody',
                {
                  defaultMessage:
                    'There are unsaved changes. Are you sure you want to proceed?',
                },
              )}
            </p>
          </EuiConfirmModal>
        </EuiOverlayMask>
      );
    }
    return (
      <>
        <EuiPage style={{ background: 'transparent' }}>
          <EuiPanel>
            <EuiFlexGroup>
              <EuiFlexItem>
                {/* File name and back button */}
                <EuiFlexGroup>
                  <EuiFlexItem>
                    <EuiTitle>
                      <span style={{ fontSize: '22px' }}>
                        <EuiToolTip
                          position='right'
                          content={i18n.translate(
                            'wazuh.endpointGroups.editor.backTooltip',
                            { defaultMessage: 'Back to groups' },
                          )}
                        >
                          <EuiButtonIcon
                            aria-label={i18n.translate(
                              'wazuh.endpointGroups.editor.backAriaLabel',
                              { defaultMessage: 'Back' },
                            )}
                            color='primary'
                            iconSize='l'
                            iconType='arrowLeft'
                            onClick={() => {
                              if (this.state.hasChanges) {
                                showModal();
                              } else {
                                this.props.cleanFileContent();
                              }
                            }}
                          />
                        </EuiToolTip>
                        <FormattedMessage
                          id='wazuh.endpointGroups.editor.title'
                          defaultMessage='{fileName} {of} {groupName} {group}'
                          values={{
                            fileName: name,
                            groupName,
                            of: (
                              <span style={{ color: 'grey' }}>
                                {i18n.translate(
                                  'wazuh.endpointGroups.editor.titleOf',
                                  { defaultMessage: 'of' },
                                )}
                              </span>
                            ),
                            group: (
                              <span style={{ color: 'grey' }}>
                                {i18n.translate(
                                  'wazuh.endpointGroups.editor.titleGroup',
                                  { defaultMessage: 'group' },
                                )}
                              </span>
                            ),
                          }}
                        />
                      </span>
                    </EuiTitle>
                  </EuiFlexItem>
                  <EuiFlexItem />
                  <EuiFlexItem grow={false}>
                    <ButtonAboutCentralizedConfiguration />
                  </EuiFlexItem>
                  {isEditable && (
                    <EuiFlexItem grow={false}>{saveButton}</EuiFlexItem>
                  )}
                </EuiFlexGroup>
                <EuiSpacer size='m' />
                {isEditable && <RemoteCommandsWarning />}
                {showUnclassifiedEventsWarning && <UnclassifiedEventsWarning />}
                {xmlError && (
                  <Fragment>
                    <span style={{ color: 'red' }}> {xmlError}</span>
                    <EuiSpacer size='s' />
                  </Fragment>
                )}
                <EuiFlexGroup>
                  <EuiFlexItem>
                    <EuiFlexGroup>
                      <EuiFlexItem className='codeEditorWrapper'>
                        {(isEditable && (
                          <EuiCodeEditor
                            theme='textmate'
                            width='100%'
                            height={`calc(100vh - ${
                              (xmlError ? 250 : 230) +
                              REMOTE_COMMANDS_WARNING_HEIGHT +
                              (showUnclassifiedEventsWarning
                                ? UNCLASSIFIED_EVENTS_WARNING_HEIGHT
                                : 0)
                            }px)`}
                            value={content}
                            onChange={this.onContentChange}
                            mode='xml'
                            wrapEnabled
                            setOptions={this.codeEditorOptions}
                            annotations={toXMLErrorAnnotations(xmlIssue)}
                            aria-label={i18n.translate(
                              'wazuh.endpointGroups.editor.codeEditorAriaLabel',
                              { defaultMessage: 'Code Editor' },
                            )}
                          />
                        )) || (
                          <EuiCodeBlock
                            language='json'
                            fontSize='m'
                            paddingSize='m'
                            overflowHeight={this.height}
                          >
                            {content}
                          </EuiCodeBlock>
                        )}
                      </EuiFlexItem>
                    </EuiFlexGroup>
                  </EuiFlexItem>
                </EuiFlexGroup>
              </EuiFlexItem>
            </EuiFlexGroup>
          </EuiPanel>
        </EuiPage>
        {modal}
      </>
    );
  }
}

const mapStateToProps = state => {
  return {
    state: state.groupsReducers,
  };
};

const mapDispatchToProps = dispatch => {
  return {
    cleanFileContent: () => dispatch(cleanFileContent()),
    updateFileEditorHasChanges: hasChanges =>
      dispatch(updateFileEditorHasChanges(hasChanges)),
  };
};

export default connect(mapStateToProps, mapDispatchToProps)(WzGroupsEditor);
