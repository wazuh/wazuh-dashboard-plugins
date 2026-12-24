import React, { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { i18n } from '@osd/i18n';
import { EuiButton, EuiButtonGroup, EuiCallOut, EuiSpacer } from '@elastic/eui';
import { UI_LOGGER_LEVELS } from '../../../../../../../common/constants';
import { useUserPermissionsRequirements } from '../../../../../../components/common/hooks/useUserPermissions';
import { WzPermissionsFormatted } from '../../../../../../components/common/permissions/format';
import { WzEmptyPromptNoPermissions } from '../../../../../../components/common/permissions/prompt';
import { getToasts } from '../../../../../../kibana-services';
import { getErrorOrchestrator } from '../../../../../../react-services/common-services';
import {
  UI_ERROR_SEVERITIES,
  type UILogLevel,
} from '../../../../../../react-services/error-orchestrator/types';
import WzConfigurationOverview from '../configuration-overview';
import WzLoading from '../util-components/loading';
import WzWazuhAPINotReachable from '../util-components/wz-api-not-reachable';
import {
  searchableSettingsRegistry,
  type SearchableSettingField,
} from '../utils/searchable-settings-registry';
import {
  saveManagerConfiguration,
  validateClusterConfiguration,
} from '../utils/wz-fetch';
import { readYamlError, type YamlPath } from '../utils/yaml-document';
import { DiscardChangesModal } from './discard-changes-modal';
import { ManagerField } from './manager-field';
import { RestartNodeButton } from './restart-node-button';
import { UnsavedChangesBar } from './unsaved-changes-bar';
import { useManagerConfiguration } from './use-manager-configuration';
import { YamlEditor } from './yaml-editor';
import './manager-configuration.scss';

type View = 'form' | 'yaml';

/** The section whose changes the manager only takes from who can read its
 * secrets: every indexer host receives the credential of the manager. */
const SECTION_WITH_SECRETS = 'indexer';

const managerPaths = searchableSettingsRegistry.flatMap(entry =>
  entry.kind !== 'list' && entry.managerPath ? [entry.managerPath] : [],
);

interface ConfigurationState {
  configurationReducers: {
    clusterNodeSelected: string | false;
    refreshTime: unknown;
  };
}

interface ManagerConfigurationProps {
  /** Why the nodes of the cluster could not be read. */
  nodesError?: Error;
}

const ManagerConfiguration = ({ nodesError }: ManagerConfigurationProps) => {
  const { clusterNodeSelected: node, refreshTime } = useSelector(
    (state: ConfigurationState) => state.configurationReducers,
  );
  const configuration = useManagerConfiguration(node, refreshTime);
  const { hasChanges, yamlError, getField } = configuration;

  const [view, setView] = useState<View>('form');
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string>();
  const [needsRestart, setNeedsRestart] = useState(false);
  /** What to do once the user agrees to lose the changes. */
  const [pendingLeave, setPendingLeave] = useState<() => void>();

  const nodeResource = `node:id:${node || '*'}`;
  const updatePermissions = [
    { action: 'cluster:update_config', resource: nodeResource },
  ];
  const secretsPermissions = [
    { action: 'cluster:read_secrets', resource: nodeResource },
  ];
  const [missingUpdate] = useUserPermissionsRequirements(updatePermissions);
  const [missingSecrets] = useUserPermissionsRequirements(secretsPermissions);
  const canUpdate = !missingUpdate;
  const canUpdateSecrets = canUpdate && !missingSecrets;

  // A save that ends after the node changed says nothing about the new one.
  const currentNode = useRef(node);
  useEffect(() => {
    currentNode.current = node;
    setSaveError(undefined);
    setNeedsRestart(false);
  }, [node]);

  useEffect(() => {
    if (!hasChanges) {
      return;
    }
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasChanges]);

  const confirmLeave = (proceed: () => void) =>
    hasChanges ? setPendingLeave(() => proceed) : proceed();

  // The form checks what was changed with it. The rest is up to the manager,
  // which validates the whole file before it saves it.
  const invalidCount =
    view === 'form' && !yamlError
      ? managerPaths
          .map(path => getField(path))
          .filter(({ isChanged, errors }) => isChanged && errors).length
      : 0;

  const problem = yamlError
    ? yamlError.message
    : invalidCount
    ? i18n.translate('wazuh.configuration.managerConfiguration.invalidFields', {
        defaultMessage:
          '{invalidCount, plural, one {# setting has} other {# settings have}} an error. Fix it to save the changes',
        values: { invalidCount },
      })
    : undefined;

  const save = async () => {
    const savedNode = node as string;
    const { text } = configuration;
    if (readYamlError(text)) {
      return;
    }

    setIsSaving(true);
    setSaveError(undefined);
    try {
      await saveManagerConfiguration(savedNode, text);
    } catch (error) {
      // The changes stay, so what the manager rejected can be fixed.
      if (currentNode.current === savedNode) {
        setSaveError((error as Error).message || String(error));
      }
      setIsSaving(false);
      return;
    }

    if (currentNode.current === savedNode) {
      configuration.markAsSaved(text);
      setNeedsRestart(true);
    }
    getToasts().addSuccess(
      i18n.translate('wazuh.configuration.managerConfiguration.savedToast', {
        defaultMessage: 'The configuration of {node} was saved',
        values: { node: savedNode },
      }),
    );

    try {
      await validateClusterConfiguration();
    } catch (error) {
      getErrorOrchestrator().handleError({
        context: `${ManagerConfiguration.name}.save`,
        level: UI_LOGGER_LEVELS.WARNING as UILogLevel,
        severity: UI_ERROR_SEVERITIES.BUSINESS,
        error: {
          error,
          message: (error as Error).message || String(error),
          title: i18n.translate(
            'wazuh.configuration.managerConfiguration.validationErrorTitle',
            {
              defaultMessage:
                'The configuration was saved, but the validation of the cluster found a problem',
            },
          ),
        },
      });
    } finally {
      setIsSaving(false);
    }
  };

  const renderField = (entry: SearchableSettingField) => {
    const path = entry.managerPath as YamlPath;
    return (
      <ManagerField
        key={entry.id}
        label={entry.label}
        field={getField(path)}
        isInverted={entry.isInverted}
        isDisabled={
          isSaving ||
          !(path[0] === SECTION_WITH_SECRETS ? canUpdateSecrets : canUpdate)
        }
        onChange={value => configuration.setValue(path, value)}
        onReset={() => configuration.resetValue(path)}
      />
    );
  };

  /** What takes the place of the settings, if anything. */
  const getContent = () => {
    const error = node ? configuration.loadError : nodesError;
    if (error) {
      const { response } = error as Error & { response?: { status?: number } };
      return response?.status === 403 ? (
        <WzEmptyPromptNoPermissions
          permissions={[{ action: 'cluster:read', resource: nodeResource }]}
        />
      ) : (
        <WzWazuhAPINotReachable error={error.message} />
      );
    }
    if (configuration.isLoading) {
      return <WzLoading />;
    }
    if (view === 'yaml') {
      return (
        <YamlEditor
          node={node as string}
          value={configuration.text}
          issue={yamlError}
          isReadOnly={!canUpdate || isSaving}
          onChange={configuration.setText}
        />
      );
    }
    if (yamlError) {
      return (
        <EuiCallOut
          color='danger'
          iconType='alert'
          title={i18n.translate(
            'wazuh.configuration.managerConfiguration.formUnavailableTitle',
            { defaultMessage: 'The form can’t read the configuration file' },
          )}
        >
          <p>{yamlError.message}</p>
          <EuiButton color='danger' size='s' onClick={() => setView('yaml')}>
            {i18n.translate(
              'wazuh.configuration.managerConfiguration.openYamlEditor',
              { defaultMessage: 'Fix it in the YAML editor' },
            )}
          </EuiButton>
        </EuiCallOut>
      );
    }
  };

  const content = getContent();
  const isLoaded = Boolean(
    node && !configuration.loadError && !configuration.isLoading,
  );

  const notices = isLoaded && (
    <>
      <EuiButtonGroup
        legend={i18n.translate(
          'wazuh.configuration.managerConfiguration.viewLegend',
          { defaultMessage: 'How to edit the configuration' },
        )}
        color='primary'
        idSelected={view}
        options={[
          {
            id: 'form',
            label: i18n.translate(
              'wazuh.configuration.managerConfiguration.formView',
              { defaultMessage: 'Form' },
            ),
          },
          {
            id: 'yaml',
            label: i18n.translate(
              'wazuh.configuration.managerConfiguration.yamlView',
              { defaultMessage: 'YAML editor' },
            ),
          },
        ]}
        onChange={id => setView(id as View)}
      />
      <EuiSpacer size='m' />
      {!canUpdate && (
        <>
          <EuiCallOut
            size='s'
            color='warning'
            iconType='lock'
            title={i18n.translate(
              'wazuh.configuration.managerConfiguration.readOnlyTitle',
              {
                defaultMessage:
                  'You can see this configuration, but not change it. It requires:',
              },
            )}
          >
            {WzPermissionsFormatted(updatePermissions)}
          </EuiCallOut>
          <EuiSpacer size='m' />
        </>
      )}
      {saveError && (
        <>
          <EuiCallOut
            color='danger'
            iconType='alert'
            title={i18n.translate(
              'wazuh.configuration.managerConfiguration.saveErrorTitle',
              {
                defaultMessage: 'The changes were not saved',
              },
            )}
            data-test-subj='managerConfiguration-saveError'
          >
            <p>{saveError}</p>
          </EuiCallOut>
          <EuiSpacer size='m' />
        </>
      )}
      {needsRestart && (
        <>
          <EuiCallOut
            size='s'
            iconType='iInCircle'
            title={i18n.translate(
              'wazuh.configuration.managerConfiguration.restartNotice',
              {
                defaultMessage:
                  'The saved changes will not take effect until {node} is restarted.',
                values: { node },
              },
            )}
          />
          <EuiSpacer size='m' />
        </>
      )}
    </>
  );

  return (
    <>
      <WzConfigurationOverview
        manager={{
          content,
          notices,
          getField,
          renderField,
          confirmLeave,
          actions: node && (
            <RestartNodeButton
              node={node}
              onRestarted={() => setNeedsRestart(false)}
            />
          ),
          getSectionNotice: (goto: string) =>
            goto === SECTION_WITH_SECRETS &&
            canUpdate &&
            !canUpdateSecrets && (
              <>
                <EuiCallOut
                  size='s'
                  color='warning'
                  iconType='lock'
                  title={i18n.translate(
                    'wazuh.configuration.managerConfiguration.secretsTitle',
                    {
                      defaultMessage:
                        'The hosts of this section receive the credentials of the manager. Changing it also requires:',
                    },
                  )}
                >
                  {WzPermissionsFormatted(secretsPermissions)}
                </EuiCallOut>
                <EuiSpacer size='m' />
              </>
            ),
        }}
      />
      {isLoaded && hasChanges && (
        <UnsavedChangesBar
          node={node as string}
          problem={problem}
          isSaving={isSaving}
          onReset={() => setPendingLeave(() => configuration.reset)}
          onSave={save}
        />
      )}
      {pendingLeave && (
        <DiscardChangesModal
          node={node as string}
          onCancel={() => setPendingLeave(undefined)}
          onConfirm={() => {
            setPendingLeave(undefined);
            setSaveError(undefined);
            pendingLeave();
          }}
        />
      )}
    </>
  );
};

export default ManagerConfiguration;
