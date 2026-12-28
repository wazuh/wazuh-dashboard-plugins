import React, { useState, useEffect } from 'react';
import {
  EuiButton,
  EuiTitle,
  EuiFlyoutHeader,
  EuiFlyoutBody,
  EuiForm,
  EuiFormRow,
  EuiSpacer,
  EuiFlexGroup,
  EuiFlexItem,
  EuiSuperSelect,
  EuiInMemoryTable,
  EuiConfirmModal,
  EuiOverlayMask,
  EuiFieldText,
  EuiText,
} from '@elastic/eui';
import { i18n } from '@osd/i18n';
import { WzRequest } from '../../../react-services/wz-request';
import { ErrorHandler } from '../../../react-services/error-handler';
import { UI_LOGGER_LEVELS } from '../../../../common/constants';
import { UI_ERROR_SEVERITIES } from '../../../react-services/error-orchestrator/types';
import { getErrorOrchestrator } from '../../../react-services/common-services';
import { WzFlyout } from '../../common/flyouts';
import { WzButtonPermissions } from '../../common/permissions/button';
import { IndexerPermissionsCallout } from '../components/indexer-permissions-callout';
import { getAgentReadScope } from '../services/agent-read-scope';

export const CreatePolicyFlyout = ({ closeFlyout }) => {
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [resources, setResources] = useState([]);
  const [resourceValue, setResourceValue] = useState('');
  const [resourceIdentifierValue, setResourceIdentifierValue] = useState('');
  const [availableResources, setAvailableResources] = useState([]);
  const [addedActions, setAddedActions] = useState([]);
  const [availableActions, setAvailableActions] = useState([]);
  const [addedResources, setAddedResources] = useState([]);
  const [actions, setActions] = useState([]);
  const [actionValue, setActionValue] = useState('');
  const [policyName, setPolicyName] = useState('');
  const [effectValue, setEffectValue] = useState();
  const [hasChanges, setHasChanges] = useState(false);

  const actionsColumns = [
    {
      field: 'action',
      name: i18n.translate(
        'wazuh.security.createPolicy.actionsTable.columns.action',
        {
          defaultMessage: 'Actions',
        },
      ),
      sortable: true,
      truncateText: true,
    },
    {
      name: '',
      actions: [
        {
          name: i18n.translate(
            'wazuh.security.createPolicy.actionsTable.removeAction.name',
            {
              defaultMessage: 'Remove',
            },
          ),
          description: i18n.translate(
            'wazuh.security.createPolicy.actionsTable.removeAction.description',
            { defaultMessage: 'Remove this action' },
          ),
          type: 'icon',
          color: 'danger',
          icon: 'trash',
          onClick: action => removeAction(action),
        },
      ],
    },
  ];

  const resourcesColumns = [
    {
      field: 'resource',
      name: i18n.translate(
        'wazuh.security.createPolicy.resourcesTable.columns.resource',
        {
          defaultMessage: 'Resources',
        },
      ),
      sortable: true,
      truncateText: true,
    },
    {
      name: '',
      actions: [
        {
          name: i18n.translate(
            'wazuh.security.createPolicy.resourcesTable.removeAction.name',
            {
              defaultMessage: 'Remove',
            },
          ),
          description: i18n.translate(
            'wazuh.security.createPolicy.resourcesTable.removeAction.description',
            { defaultMessage: 'Remove this resource' },
          ),
          type: 'icon',
          color: 'danger',
          icon: 'trash',
          onClick: resource => removeResource(resource),
        },
      ],
    },
  ];

  const effectOptions = [
    {
      value: 'allow',
      inputDisplay: i18n.translate(
        'wazuh.security.createPolicy.effectOptions.allow',
        {
          defaultMessage: 'Allow',
        },
      ),
    },
    {
      value: 'deny',
      inputDisplay: i18n.translate(
        'wazuh.security.createPolicy.effectOptions.deny',
        {
          defaultMessage: 'Deny',
        },
      ),
    },
  ];

  async function getData() {
    const resourcesRequest = await WzRequest.apiReq(
      'GET',
      '/security/resources',
      {},
    );
    const actionsRequest = await WzRequest.apiReq(
      'GET',
      '/security/actions',
      {},
    );
    const resourcesData = resourcesRequest?.data?.data || {};
    setAvailableResources(resourcesData);

    const actionsData = actionsRequest?.data?.data || {};
    setAvailableActions(actionsData);
    const actions = Object.keys(actionsData)
      .map((x, idx) => {
        return {
          id: idx,
          value: x,
          inputDisplay: x,
          dropdownDisplay: (
            <>
              <strong>{x}</strong>
              <EuiText size='s' color='subdued'>
                <p className='euiTextColor--subdued'>
                  {actionsData[x].description}
                </p>
              </EuiText>
            </>
          ),
        };
      })
      .sort((a, b) => a.value.localeCompare(b.value));
    setActions(actions);
  }

  const loadResources = () => {
    let allResources = [];
    addedActions.forEach(x => {
      const res = (availableActions[x.action] || {})['resources'];
      allResources = allResources.concat(res);
    });
    const allResourcesSet = new Set(allResources);
    const resources = Array.from(allResourcesSet)
      .map((x, idx) => {
        return {
          id: idx,
          value: x,
          inputDisplay: x,
          dropdownDisplay: (
            <>
              <strong>{x}</strong>
              <EuiText size='s' color='subdued'>
                <p className='euiTextColor--subdued'>
                  {availableResources[x].description}
                </p>
              </EuiText>
            </>
          ),
        };
      })
      .sort((a, b) => a.value.localeCompare(b.value));
    setResources(resources);
  };

  const removeAction = action => {
    setAddedActions(addedActions.filter(x => x !== action));
  };

  const createPolicy = async () => {
    try {
      const result = await WzRequest.apiReq('POST', '/security/policies', {
        name: policyName,
        policy: {
          actions: addedActions.map(x => x.action),
          resources: addedResources.map(x => x.resource),
          effect: effectValue,
        },
      });
      const resultData = result?.data?.data;
      if (resultData?.failed_items && resultData?.failed_items?.length) {
        return;
      }
      ErrorHandler.info(
        i18n.translate('wazuh.security.createPolicy.createSuccess', {
          defaultMessage: 'Policy was successfully created',
        }),
        '',
      );
      setPolicyName('');
      setAddedActions([]);
      setAddedResources([]);
      setEffectValue(null);
    } catch (error) {
      const options = {
        context: `${CreatePolicyFlyout.name}.createPolicy`,
        level: UI_LOGGER_LEVELS.ERROR,
        severity: UI_ERROR_SEVERITIES.BUSINESS,
        store: true,
        error: {
          error: error,
          message: error.message || error,
          title: error.name || error,
        },
      };
      getErrorOrchestrator().handleError(options);
    }
    closeFlyout(true);
  };

  const getIdentifier = () => {
    const keys = Object.keys(availableResources) || [];
    return (keys[resourceValue] || ':').split(':')[1];
  };

  const addResource = () => {
    if (
      !addedResources.filter(
        x => x.resource === `${resourceValue}:${resourceIdentifierValue}`,
      ).length
    ) {
      setAddedResources(addedResources => [
        ...addedResources,
        { resource: `${resourceValue}:${resourceIdentifierValue}` },
      ]);
    }
    setResourceIdentifierValue('');
  };

  const addAction = () => {
    if (!addedActions.filter(x => x.action === actionValue).length) {
      setAddedActions(addedActions => [
        ...addedActions,
        { action: actionValue },
      ]);
    }
    setActionValue('');
  };

  const removeResource = resource => {
    setAddedResources(addedResources.filter(x => x !== resource));
  };

  const onChangePolicyName = e => {
    setPolicyName(e.target.value);
  };

  const onChangeResourceValue = async value => {
    setResourceValue(value);
    setResourceIdentifierValue('');
  };

  const onChangeActionValue = async value => {
    setActionValue(value);
  };

  const onEffectValueChange = value => {
    setEffectValue(value);
  };

  const onChangeResourceIdentifierValue = async e => {
    setResourceIdentifierValue(e.target.value);
  };

  let modal;
  if (isModalVisible) {
    modal = (
      <EuiOverlayMask>
        <EuiConfirmModal
          title={i18n.translate(
            'wazuh.security.createPolicy.unsavedChangesModal.title',
            {
              defaultMessage: 'Unsubmitted changes',
            },
          )}
          onConfirm={() => {
            setIsModalVisible(false);
            closeFlyout(false);
            setHasChanges(false);
          }}
          onCancel={() => setIsModalVisible(false)}
          cancelButtonText={i18n.translate(
            'wazuh.security.createPolicy.unsavedChangesModal.cancelButton',
            { defaultMessage: "No, don't do it" },
          )}
          confirmButtonText={i18n.translate(
            'wazuh.security.createPolicy.unsavedChangesModal.confirmButton',
            { defaultMessage: 'Yes, do it' },
          )}
        >
          <p style={{ textAlign: 'center' }}>
            {i18n.translate(
              'wazuh.security.createPolicy.unsavedChangesModal.body',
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

  useEffect(() => {
    getData();
  }, []);

  useEffect(() => {
    loadResources();
  }, [addedActions]);

  useEffect(() => {
    if (
      policyName.length ||
      actionValue.length ||
      addedActions.length ||
      addedResources.length ||
      effectValue
    ) {
      setHasChanges(true);
    } else {
      setHasChanges(false);
    }
  }, [policyName, actionValue, addedActions, addedResources, effectValue]);

  const onClose = () => {
    hasChanges ? setIsModalVisible(true) : closeFlyout(false);
  };

  const agentReadScope = getAgentReadScope([
    {
      actions: addedActions.map(({ action }) => action),
      resources: addedResources.map(({ resource }) => resource),
      effect: effectValue,
    },
  ]);

  return (
    <>
      <WzFlyout flyoutProps={{ className: 'wzApp' }} onClose={onClose}>
        <EuiFlyoutHeader hasBorder={false}>
          <EuiTitle size='m'>
            <h2>
              {i18n.translate('wazuh.security.createPolicy.title', {
                defaultMessage: 'New policy',
              })}
            </h2>
          </EuiTitle>
        </EuiFlyoutHeader>
        <EuiFlyoutBody>
          <EuiForm component='form' style={{ padding: 24 }}>
            <EuiFormRow
              label={i18n.translate('wazuh.security.createPolicy.nameLabel', {
                defaultMessage: 'Policy name',
              })}
              helpText={i18n.translate(
                'wazuh.security.createPolicy.nameHelpText',
                {
                  defaultMessage: 'Introduce a name for this new policy.',
                },
              )}
            >
              <EuiFieldText
                data-test-subj='createPolicyName'
                placeholder=''
                value={policyName}
                onChange={e => onChangePolicyName(e)}
                aria-label=''
              />
            </EuiFormRow>
            <EuiSpacer></EuiSpacer>
            <EuiFlexGroup>
              <EuiFlexItem>
                <EuiFormRow
                  data-test-subj='createPolicyActionRow'
                  label={i18n.translate(
                    'wazuh.security.createPolicy.actionLabel',
                    {
                      defaultMessage: 'Action',
                    },
                  )}
                  helpText={i18n.translate(
                    'wazuh.security.createPolicy.actionHelpText',
                    {
                      defaultMessage:
                        'Set an action where the policy will be carried out.',
                    },
                  )}
                >
                  <EuiSuperSelect
                    options={actions}
                    valueOfSelected={actionValue}
                    onChange={value => onChangeActionValue(value)}
                    itemLayoutAlign='top'
                    hasDividers
                  />
                </EuiFormRow>
              </EuiFlexItem>
              <EuiFlexItem></EuiFlexItem>
              <EuiFlexItem grow={false}>
                <EuiFormRow hasEmptyLabelSpace>
                  <EuiButton
                    data-test-subj='createPolicyAddAction'
                    onClick={() => addAction()}
                    iconType='plusInCircle'
                    disabled={!actionValue}
                  >
                    {i18n.translate(
                      'wazuh.security.createPolicy.addActionButton',
                      {
                        defaultMessage: 'Add',
                      },
                    )}
                  </EuiButton>
                </EuiFormRow>
              </EuiFlexItem>
            </EuiFlexGroup>
            {!!addedActions.length && (
              <>
                <EuiSpacer size='s'></EuiSpacer>
                <EuiFlexGroup>
                  <EuiFlexItem>
                    <EuiInMemoryTable
                      items={addedActions}
                      columns={actionsColumns}
                    />
                  </EuiFlexItem>
                </EuiFlexGroup>
              </>
            )}
            <EuiSpacer></EuiSpacer>
            <EuiFlexGroup>
              <EuiFlexItem>
                <EuiFormRow
                  label={i18n.translate(
                    'wazuh.security.createPolicy.resourceLabel',
                    {
                      defaultMessage: 'Resource',
                    },
                  )}
                  helpText={i18n.translate(
                    'wazuh.security.createPolicy.resourceHelpText',
                    {
                      defaultMessage:
                        'Select the resource to which this policy is directed.',
                    },
                  )}
                  data-test-subj='createPolicyResourceRow'
                >
                  <EuiSuperSelect
                    options={resources}
                    valueOfSelected={resourceValue}
                    onChange={value => onChangeResourceValue(value)}
                    itemLayoutAlign='top'
                    hasDividers
                    disabled={!addedActions.length}
                  />
                </EuiFormRow>
              </EuiFlexItem>
              <EuiFlexItem>
                <EuiFormRow
                  label={i18n.translate(
                    'wazuh.security.createPolicy.resourceIdentifierLabel',
                    {
                      defaultMessage: 'Resource identifier',
                    },
                  )}
                  helpText={i18n.translate(
                    'wazuh.security.createPolicy.resourceIdentifierHelpText',
                    {
                      defaultMessage:
                        'Introduce the resource identifier. Type * for all.',
                    },
                  )}
                >
                  <EuiFieldText
                    data-test-subj='createPolicyResourceIdentifier'
                    placeholder={getIdentifier()}
                    value={resourceIdentifierValue}
                    onChange={e => onChangeResourceIdentifierValue(e)}
                    disabled={!resourceValue}
                  />
                </EuiFormRow>
              </EuiFlexItem>
              <EuiFlexItem grow={false}>
                <EuiFormRow hasEmptyLabelSpace>
                  <EuiButton
                    data-test-subj='createPolicyAddResource'
                    onClick={() => addResource()}
                    iconType='plusInCircle'
                    disabled={!resourceIdentifierValue}
                  >
                    {i18n.translate(
                      'wazuh.security.createPolicy.addResourceButton',
                      {
                        defaultMessage: 'Add',
                      },
                    )}
                  </EuiButton>
                </EuiFormRow>
              </EuiFlexItem>
            </EuiFlexGroup>
            {!!addedResources.length && (
              <>
                <EuiSpacer size='s'></EuiSpacer>
                <EuiFlexGroup>
                  <EuiFlexItem>
                    <EuiInMemoryTable
                      items={addedResources}
                      columns={resourcesColumns}
                    />
                  </EuiFlexItem>
                </EuiFlexGroup>
              </>
            )}
            <EuiSpacer></EuiSpacer>
            <EuiFormRow
              label={i18n.translate('wazuh.security.createPolicy.effectLabel', {
                defaultMessage: 'Select an effect',
              })}
              helpText={i18n.translate(
                'wazuh.security.createPolicy.effectHelpText',
                {
                  defaultMessage: 'Select an effect.',
                },
              )}
              data-test-subj='createPolicyEffectRow'
            >
              <EuiSuperSelect
                options={effectOptions}
                valueOfSelected={effectValue}
                onChange={value => onEffectValueChange(value)}
              />
            </EuiFormRow>
            {agentReadScope && (
              <>
                <EuiSpacer />
                <IndexerPermissionsCallout scope={agentReadScope} />
              </>
            )}
            <EuiSpacer />
            <WzButtonPermissions
              buttonType='default'
              permissions={[{ action: 'security:create', resource: '*:*:*' }]}
              data-test-subj='createPolicyButton'
              disabled={
                !policyName ||
                !addedActions.length ||
                !addedResources.length ||
                !effectValue
              }
              onClick={() => {
                createPolicy();
              }}
              fill
            >
              {i18n.translate('wazuh.security.createPolicy.createButton', {
                defaultMessage: 'Create policy',
              })}
            </WzButtonPermissions>
          </EuiForm>
        </EuiFlyoutBody>
      </WzFlyout>
      {modal}
    </>
  );
};
