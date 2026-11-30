import React, { useState, useEffect } from 'react';
import {
  EuiFlexGroup,
  EuiFlexItem,
  EuiPanel,
  EuiTitle,
  EuiPage,
  EuiPageBody,
  EuiSpacer,
  EuiText,
  EuiProgress,
  EuiToolTip,
  EuiButtonIcon,
} from '@elastic/eui';
import { i18n } from '@osd/i18n';
import { UI_LOGGER_LEVELS } from '../../../../../../common/constants';
import { UI_ERROR_SEVERITIES } from '../../../../../react-services/error-orchestrator/types';
import { ErrorHandler } from '../../../../../react-services/error-management';
import './register-agent.scss';
import { Steps } from '../steps/steps';
import { InputForm } from '../../../../common/form';
import {
  getGroups,
  getMasterConfiguration,
  resolveRegistrationPassword,
} from '../../services/register-agent-services';
import { useForm } from '../../../../common/form/hooks';
import { FormConfiguration } from '../../../../common/form/types';
import { useSelector } from 'react-redux';
import {
  withErrorBoundary,
  withGlobalBreadcrumb,
  withRouteResolvers,
  withUserAuthorizationPrompt,
} from '../../../../common/hocs';
import { useUserPermissionsRequirements } from '../../../../common/hooks/useUserPermissions';
import GroupInput from '../../components/group-input/group-input';
import { OsCard } from '../../components/os-selector/os-card/os-card';
import {
  validateAgentName,
  validateExistingEnrollmentToken,
} from '../../utils/validations';
import {
  validateEnrollmentTokenDescription,
  validateEnrollmentTokenMaxUses,
  validateEnrollmentTokenTtl,
} from '../../../../../services/enrollment-tokens';
import { EnrollmentToken } from '../../interfaces/types';
import { AddressComboBox } from '../../../../enrollment-tokens/components/address-combo-box';
import { useClearPrefilledAddressOutsideCertificate } from '../../../../enrollment-tokens/components/address-outside-certificate-warning';
import {
  getOverriddenFieldProps,
  getServerEndpointOverrides,
} from '../../../../common/remember-server-endpoint';
import { compose } from 'redux';
import { endpointSummary } from '../../../../../utils/applications';
import { getWazuhCorePlugin } from '../../../../../kibana-services';
import { getErrorOrchestrator } from '../../../../../react-services/common-services';
import { nestedResolve } from '../../../../../services/resolves';
import NavigationService from '../../../../../react-services/navigation-service';
import { SECTIONS } from '../../../../../sections';
import { getWazuhAPIVersion } from '../../../services';

export const RegisterAgent = compose(
  withErrorBoundary,
  withRouteResolvers({ nestedResolve }),
  withGlobalBreadcrumb([
    {
      text: endpointSummary.breadcrumbLabel,
      href: `#${endpointSummary.redirectTo()}`,
    },
    {
      text: i18n.translate('wazuh.endpointsSummary.registerAgent.breadcrumb', {
        defaultMessage: 'Deploy new agent',
      }),
    },
  ]),
  withUserAuthorizationPrompt([
    [{ action: 'agent:create', resource: '*:*:*' }],
  ]),
)(() => {
  const configuration = useSelector(
    (state: { appConfig: { data: any } }) => state.appConfig.data,
  );
  /* Reported by the address input, to warn about an address the manager would
  refuse. */
  const [certificateNames, setCertificateNames] = useState<string[]>([]);
  /* The settings forced in the configuration file prefill locked inputs. */
  const [serverEndpointOverrides] = useState(getServerEndpointOverrides);
  const [wazuhVersion, setWazuhVersion] = useState('');
  const [loading, setLoading] = useState(false);
  const [wazuhPassword, setWazuhPassword] = useState('');
  const [groups, setGroups] = useState([]);
  const [needsPassword, setNeedsPassword] = useState<boolean>(false);
  const [enrollmentToken, setEnrollmentToken] =
    useState<EnrollmentToken | null>(null);
  const [missingPasswordReadPermissions] = useUserPermissionsRequirements([
    [{ action: 'cluster:update_config', resource: 'node:id:*' }],
  ]);
  const canReadAuthdPassword = !missingPasswordReadPermissions;
  /* Minting a token is how the wizard deploys an agent. A server that does not
  know the action -- one older than the mint endpoint, or whose RBAC policy
  predates it -- reports it as missing here, which is also what a user without
  the permission gets. Both can still paste a stored token, and fall back to
  the enrollment password path until they do. */
  const [missingEnrollmentTokenPermissions] = useUserPermissionsRequirements([
    [{ action: 'enrollment_token:create', resource: '*:*:*' }],
  ]);
  const canCreateEnrollmentToken = !missingEnrollmentTokenPermissions;

  /* A group created from the wizard is selected right away, so the list it is
  picked from has to be read again. */
  const refreshGroups = async () => {
    try {
      setGroups(await getGroups());
    } catch (error) {
      const options = {
        context: 'RegisterAgent.refreshGroups',
        level: UI_LOGGER_LEVELS.ERROR,
        severity: UI_ERROR_SEVERITIES.BUSINESS,
        display: true,
        store: false,
        error: {
          error: error,
          message: error.message || error,
          title: error.name || error,
        },
      };
      ErrorHandler.handleError(error, options);
    }
  };

  const sslVerificationLabel = i18n.translate(
    'wazuh.endpointsSummary.registerAgent.sslVerificationLabel',
    {
      defaultMessage: 'Verify the manager certificate',
    },
  );

  const initialFields: FormConfiguration = {
    operatingSystemSelection: {
      type: 'custom',
      initialValue: '',
      component: props => {
        return <OsCard {...props} />;
      },
      options: {
        groups,
      },
    },
    /* The same input as the token flyout's: the token minted here carries
    this address, and the manager refuses one outside its listener
    certificate, so the names in it are offered. */
    serverAddress: {
      type: 'custom',
      initialValue: configuration['enrollment.dns'] || '',
      ...getOverriddenFieldProps(serverEndpointOverrides.address),
      validate: getWazuhCorePlugin().SettingsValidator.serverEndpointAddress,
      component: props => (
        <AddressComboBox
          {...props}
          onNamesLoaded={setCertificateNames}
          help={
            <EuiText size='xs' color='subdued'>
              {i18n.translate(
                'wazuh.endpointsSummary.serverAddress.addressHint',
                {
                  defaultMessage:
                    "The address agents connect to. Pick one from the list, the addresses in the manager's certificate.",
                },
              )}
            </EuiText>
          }
          data-test-subj='registerAgentServerAddress'
        />
      ),
    },
    /* The port and the path prefix complete the endpoint the agent is
    installed with. Both are optional: left empty, they are omitted from the
    generated command and the agent applies its own defaults. */
    serverPort: {
      type: 'text',
      initialValue: configuration['enrollment.port'] || '',
      ...getOverriddenFieldProps(serverEndpointOverrides.port),
      validate: getWazuhCorePlugin().SettingsValidator.serverEndpointPort,
    },
    serverPath: {
      type: 'text',
      initialValue: configuration['enrollment.path'] || '',
      ...getOverriddenFieldProps(serverEndpointOverrides.path),
      validate: getWazuhCorePlugin().SettingsValidator.serverEndpointPathPrefix,
    },
    /* A token the operator kept from an earlier mint. Filling it deploys with
    that token instead of asking the server for a new one, so it excludes the
    three fields below. */
    existingEnrollmentToken: {
      type: 'text',
      initialValue: '',
      validate: validateExistingEnrollmentToken,
    },
    /* These three parameterize the token the server mints, not the agent
    install, and all are optional: left empty the wizard asks for a 1 day
    lifetime and the server allows unlimited enrollments. */
    enrollmentTokenTtl: {
      type: 'text',
      initialValue: '',
      validate: validateEnrollmentTokenTtl,
    },
    enrollmentTokenMaxUses: {
      type: 'number',
      initialValue: '',
      validate: validateEnrollmentTokenMaxUses,
    },
    /* Free text kept with the token on the server so it can be told apart from
    the others when they are listed later. It never reaches the agent. */
    enrollmentTokenDescription: {
      type: 'text',
      initialValue: '',
      validate: validateEnrollmentTokenDescription,
    },
    agentName: {
      type: 'text',
      initialValue: '',
      validate: validateAgentName,
    },
    /* Enrollment authenticates one way, agent to manager, so the manager is
    authenticated solely by TLS. The agent verifies by default against the CA
    the enrollment token delivers, and turning this off generates an explicit
    WAZUH_SSL_VERIFICATION=none opt-out. */
    sslVerification: {
      type: 'switch',
      initialValue: true,
      options: {
        switch: {
          values: {
            enabled: {
              label: sslVerificationLabel,
              value: true,
            },
            disabled: {
              label: sslVerificationLabel,
              value: false,
            },
          },
        },
      },
    },

    agentGroups: {
      type: 'custom',
      initialValue: [],
      component: props => {
        return <GroupInput {...props} onGroupCreated={refreshGroups} />;
      },
      options: {
        groups,
      },
    },
  };

  const form = useForm(initialFields);
  useClearPrefilledAddressOutsideCertificate(
    form.fields.serverAddress,
    certificateNames,
  );

  const getMasterConfig = async () => {
    return await getMasterConfiguration();
  };

  useEffect(() => {
    const fetchData = async () => {
      // Resolve all the
      const [wazuhVersionResult, masterConfigResult, groupsResult] =
        await Promise.allSettled([
          getWazuhAPIVersion('RegisterAgent.getWazuhVersion'),
          getMasterConfig(),
          getGroups(),
        ]);

      // Handle master config
      if (masterConfigResult.status === 'fulfilled') {
        const { needsPassword, password } = resolveRegistrationPassword(
          masterConfigResult.value.auth,
        );
        setNeedsPassword(needsPassword);
        setWazuhPassword(password);
      }

      // Handle wazuh version
      if (wazuhVersionResult.status === 'fulfilled') {
        const wazuhVersion = wazuhVersionResult.value;
        setWazuhVersion(wazuhVersion || '');
      }

      // Handle groups
      if (groupsResult.status === 'fulfilled') {
        const groups = groupsResult.value;
        setGroups(groups);
      }

      // Handle individual errors
      const errors = [wazuhVersionResult, masterConfigResult, groupsResult]
        .filter(result => result.status === 'rejected')
        .map(result => result.reason);

      if (errors.length > 0) {
        errors.forEach(error => {
          const options = {
            context: 'RegisterAgent',
            level: UI_LOGGER_LEVELS.ERROR,
            severity: UI_ERROR_SEVERITIES.BUSINESS,
            display: true,
            store: false,
            error: {
              error: error,
              message: error.message || error,
              title: error.name || error,
            },
          };
          ErrorHandler.handleError(error, options);
        });
      }
      setLoading(false);
    };

    fetchData();
  }, []);

  const osCard = (
    <InputForm {...form.fields.operatingSystemSelection}></InputForm>
  );

  const goBackEndpointSummary = () => {
    NavigationService.getInstance().navigate(`/${SECTIONS.AGENTS_PREVIEW}`);
  };

  return (
    <div>
      <EuiPage style={{ background: 'transparent' }}>
        <EuiPageBody>
          <EuiFlexGroup>
            <EuiFlexItem>
              <EuiPanel className='register-agent-wizard-container'>
                <EuiFlexGroup>
                  <EuiFlexItem>
                    <EuiFlexGroup>
                      <EuiFlexItem grow={false} style={{ marginRight: 0 }}>
                        <EuiToolTip
                          position='right'
                          content={i18n.translate(
                            'wazuh.endpointsSummary.registerAgent.backTooltip',
                            {
                              defaultMessage: 'Back to Endpoints',
                            },
                          )}
                        >
                          <EuiButtonIcon
                            aria-label={i18n.translate(
                              'wazuh.endpointsSummary.registerAgent.backAriaLabel',
                              {
                                defaultMessage: 'Back',
                              },
                            )}
                            style={{ marginTop: 4 }}
                            color='primary'
                            iconSize='l'
                            iconType='arrowLeft'
                            onClick={() => goBackEndpointSummary()}
                          />
                        </EuiToolTip>
                      </EuiFlexItem>
                      <EuiFlexItem grow={false}>
                        <EuiTitle size='s'>
                          <h2>
                            {i18n.translate(
                              'wazuh.endpointsSummary.registerAgent.title',
                              {
                                defaultMessage: 'Deploy new agent',
                              },
                            )}
                          </h2>
                        </EuiTitle>
                      </EuiFlexItem>
                    </EuiFlexGroup>
                  </EuiFlexItem>
                </EuiFlexGroup>
                <EuiSpacer />
                {loading ? (
                  <>
                    <EuiFlexItem>
                      <EuiProgress size='xs' color='primary' />
                    </EuiFlexItem>
                    <EuiSpacer></EuiSpacer>
                  </>
                ) : (
                  <EuiFlexItem>
                    <Steps
                      form={form}
                      needsPassword={needsPassword}
                      wazuhPassword={wazuhPassword}
                      canReadAuthdPassword={canReadAuthdPassword}
                      canCreateEnrollmentToken={canCreateEnrollmentToken}
                      enrollmentToken={enrollmentToken}
                      onEnrollmentTokenChange={setEnrollmentToken}
                      certificateNames={certificateNames}
                      osCard={osCard}
                    />
                  </EuiFlexItem>
                )}
              </EuiPanel>
            </EuiFlexItem>
          </EuiFlexGroup>
        </EuiPageBody>
      </EuiPage>
    </div>
  );
});
