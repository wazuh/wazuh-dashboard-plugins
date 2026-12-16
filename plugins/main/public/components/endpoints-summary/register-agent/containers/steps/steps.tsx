import React, { useEffect, useState } from 'react';
import {
  EuiCallOut,
  EuiSteps,
  EuiButton,
  EuiCode,
  EuiLink,
  EuiText,
} from '@elastic/eui';
import { i18n } from '@osd/i18n';
import { FormattedMessage } from '@osd/i18n/react';
import './steps.scss';
import { OPERATING_SYSTEMS_OPTIONS } from '../../utils/register-agent-data';
import {
  IParseRegisterFormValues,
  getRegisterAgentFormValues,
  parseRegisterAgentFormValues,
} from '../../services/register-agent-services';

import { useRegisterAgentCommands } from '../../hooks/use-register-agent-commands';
import { useLeaveGuard } from '../../hooks/use-leave-guard';
import { DOCS_PATHS } from '../../../../../../common/services/docs-paths';
import { webDocumentationLink } from '../../../../../../common/services/web_documentation';
import {
  osCommandsDefinitions,
  optionalParamsDefinitions,
  tOperatingSystem,
  tOptionalParameters,
} from '../../core/config/os-commands-definitions';
import { UseFormReturn } from '../../../../common/form/types';
import CommandOutput from '../../components/command-output/command-output';
import ServerAddress from '../../components/server-address/server-address';
import OptionalsInputs from '../../components/optionals-inputs/optionals-inputs';
import EnrollmentTokenInput from '../../components/enrollment-token/enrollment-token';
import InstallCommandOptions, {
  tCommandSecret,
} from '../../components/install-command-options/install-command-options';
import LocalPackageCallout from '../../components/install-command-options/local-package-callout';
import { EnrollmentToken } from '../../interfaces/types';
import {
  getAgentCommandsStepStatus,
  tFormStepsStatus,
  getOSSelectorStepStatus,
  getServerAddressStepStatus,
  getOptionalParameterStepStatus,
  showCommandsSections,
  getEnrollmentTokenStepStatus,
  getIncompleteSteps,
  getInvalidFields,
  tFormFieldsLabel,
  tFormStepsLabel,
} from '../../services/register-agent-steps-status-services';
import OsCommandWarning from '../../components/command-output/os-warning';
import { endpointSummary } from '../../../../../utils/applications';
import { SECTIONS } from '../../../../../sections';
import NavigationService from '../../../../../react-services/navigation-service';

/* The step and field labels are internal keys the status services return; the
names shown in the warning callouts are looked up here. */
const STEP_LABELS: Record<tFormStepsLabel, string> = {
  [tFormStepsLabel.operatingSystemSelection]: i18n.translate(
    'wazuh.endpointsSummary.registerAgentSteps.stepLabels.operatingSystem',
    { defaultMessage: 'the operating system' },
  ),
  [tFormStepsLabel.serverAddress]: i18n.translate(
    'wazuh.endpointsSummary.registerAgentSteps.stepLabels.serverAddress',
    { defaultMessage: 'the server address' },
  ),
  [tFormStepsLabel.enrollmentToken]: i18n.translate(
    'wazuh.endpointsSummary.registerAgentSteps.stepLabels.enrollmentToken',
    { defaultMessage: 'the enrollment token' },
  ),
};

const FIELD_LABELS: Record<tFormFieldsLabel, string> = {
  [tFormFieldsLabel.existingEnrollmentToken]: i18n.translate(
    'wazuh.endpointsSummary.registerAgentSteps.fieldLabels.existingEnrollmentToken',
    { defaultMessage: 'existing enrollment token' },
  ),
  [tFormFieldsLabel.enrollmentTokenTtl]: i18n.translate(
    'wazuh.endpointsSummary.registerAgentSteps.fieldLabels.enrollmentTokenTtl',
    { defaultMessage: 'enrollment token lifetime' },
  ),
  [tFormFieldsLabel.enrollmentTokenMaxUses]: i18n.translate(
    'wazuh.endpointsSummary.registerAgentSteps.fieldLabels.enrollmentTokenMaxUses',
    { defaultMessage: 'enrollment token enrollments' },
  ),
  [tFormFieldsLabel.enrollmentTokenDescription]: i18n.translate(
    'wazuh.endpointsSummary.registerAgentSteps.fieldLabels.enrollmentTokenDescription',
    { defaultMessage: 'enrollment token description' },
  ),
  [tFormFieldsLabel.agentName]: i18n.translate(
    'wazuh.endpointsSummary.registerAgentSteps.fieldLabels.agentName',
    { defaultMessage: 'agent name' },
  ),
  [tFormFieldsLabel.agentGroups]: i18n.translate(
    'wazuh.endpointsSummary.registerAgentSteps.fieldLabels.agentGroups',
    { defaultMessage: 'agent groups' },
  ),
  [tFormFieldsLabel.serverAddress]: i18n.translate(
    'wazuh.endpointsSummary.registerAgentSteps.fieldLabels.serverAddress',
    { defaultMessage: 'server address' },
  ),
  [tFormFieldsLabel.serverPort]: i18n.translate(
    'wazuh.endpointsSummary.registerAgentSteps.fieldLabels.serverPort',
    { defaultMessage: 'server port' },
  ),
  [tFormFieldsLabel.serverPath]: i18n.translate(
    'wazuh.endpointsSummary.registerAgentSteps.fieldLabels.serverPath',
    { defaultMessage: 'server path prefix' },
  ),
};

/* Joins the labels into one list ("a, b and c"), leaving the separators and the
word order to the translation. */
const joinLabels = (labels: string[]): string =>
  labels.reduce((previous, next, index) =>
    index === labels.length - 1
      ? i18n.translate(
          'wazuh.endpointsSummary.registerAgentSteps.labelListConjunction',
          {
            defaultMessage: '{previous} and {next}',
            values: { previous, next },
          },
        )
      : i18n.translate(
          'wazuh.endpointsSummary.registerAgentSteps.labelListSeparator',
          {
            defaultMessage: '{previous}, {next}',
            values: { previous, next },
          },
        ),
  );

interface IStepsProps {
  form: UseFormReturn;
  osCard: React.ReactElement;
  canCreateEnrollmentToken: boolean;
  enrollmentToken: EnrollmentToken | null;
  onEnrollmentTokenChange: (enrollmentToken: EnrollmentToken | null) => void;
  certificateNames: string[];
}

export const Steps = ({
  form,
  osCard,
  canCreateEnrollmentToken,
  enrollmentToken,
  onEnrollmentTokenChange,
  certificateNames,
}: IStepsProps) => {
  /* The 5.0 installer registers an agent only with an enrollment token, so the
  command steps are blocked until one is generated or pasted. */
  const enrollmentTokenIsMissing = !enrollmentToken;
  /* An operator who cannot mint has only the stored token path, so the commands
  are replaced by a message that names both ways to get a token. */
  const enrollmentTokenUnavailable =
    !canCreateEnrollmentToken && enrollmentTokenIsMissing;
  const initialParsedFormValues = {
    operatingSystem: {
      name: '',
      architecture: '',
    },
    optionalParams: {
      agentGroups: '',
      agentName: '',
      enrollmentToken: enrollmentToken?.token || '',
      sslVerification: true,
    },
  } as IParseRegisterFormValues;
  const [missingStepsName, setMissingStepsName] = useState<tFormStepsLabel[]>(
    [],
  );
  const [invalidFieldsName, setInvalidFieldsName] = useState<
    tFormFieldsLabel[]
  >([]);
  const [registerAgentFormValues, setRegisterAgentFormValues] =
    useState<IParseRegisterFormValues>(initialParsedFormValues);

  const missingStepsMessage = missingStepsName?.length
    ? i18n.translate(
        'wazuh.endpointsSummary.registerAgentSteps.missingStepsWarning',
        {
          defaultMessage: 'Please select {steps}.',
          values: {
            steps: joinLabels(
              missingStepsName.map(label => STEP_LABELS[label] ?? label),
            ),
          },
        },
      )
    : '';
  const invalidFieldsMessage = invalidFieldsName?.length
    ? i18n.translate(
        'wazuh.endpointsSummary.registerAgentSteps.invalidFieldsWarning',
        {
          defaultMessage:
            'There are fields with errors. Please verify them: {fields}.',
          values: {
            fields: joinLabels(
              invalidFieldsName.map(label => FIELD_LABELS[label] ?? label),
            ),
          },
        },
      )
    : '';

  useEffect(() => {
    // get form values and parse them divided in OS and optional params
    const registerAgentFormValuesParsed = parseRegisterAgentFormValues(
      getRegisterAgentFormValues(form),
      OPERATING_SYSTEMS_OPTIONS,
      initialParsedFormValues,
    );
    setRegisterAgentFormValues(registerAgentFormValuesParsed);
    setInstallCommandStepStatus(
      getAgentCommandsStepStatus(
        form.fields,
        installCommandWasCopied,
        enrollmentTokenIsMissing,
      ),
    );
    setStartCommandStepStatus(
      getAgentCommandsStepStatus(
        form.fields,
        startCommandWasCopied,
        enrollmentTokenIsMissing,
      ),
    );
    setMissingStepsName(
      getIncompleteSteps(form.fields, enrollmentTokenIsMissing) || [],
    );
    setInvalidFieldsName(getInvalidFields(form.fields) || []);
  }, [form.fields, enrollmentToken]);

  const {
    installCommand,
    localInstallCommand,
    packageName,
    urlPackage,
    startCommand,
    selectOS,
    setOptionalParams,
  } = useRegisterAgentCommands<tOperatingSystem, tOptionalParameters>({
    osDefinitions: osCommandsDefinitions,
    optionalParamsDefinitions: optionalParamsDefinitions,
  });
  /* Offline endpoints install a package the operator already copied to them. */
  const [usesLocalPackage, setUsesLocalPackage] = useState(false);
  const [showInstallCommandSecret, setShowInstallCommandSecret] =
    useState(false);
  const showsLocalInstallCommand =
    usesLocalPackage && localInstallCommand !== '';
  const localPackageKeyUrl = osCommandsDefinitions
    .find(({ name }) => name === registerAgentFormValues.operatingSystem.name)
    ?.options.find(
      ({ architecture }) =>
        architecture === registerAgentFormValues.operatingSystem.architecture,
    )
    ?.localPackageKeyUrl?.();

  // install - start commands step state
  const [installCommandWasCopied, setInstallCommandWasCopied] = useState(false);
  const [installCommandStepStatus, setInstallCommandStepStatus] =
    useState<tFormStepsStatus>(
      getAgentCommandsStepStatus(form.fields, false, enrollmentTokenIsMissing),
    );
  const [startCommandWasCopied, setStartCommandWasCopied] = useState(false);
  const [startCommandStepStatus, setStartCommandStepStatus] =
    useState<tFormStepsStatus>(
      getAgentCommandsStepStatus(form.fields, false, enrollmentTokenIsMissing),
    );

  useEffect(() => {
    if (
      registerAgentFormValues.operatingSystem.name !== '' &&
      registerAgentFormValues.operatingSystem.architecture !== ''
    ) {
      selectOS(registerAgentFormValues.operatingSystem as tOperatingSystem);
    }
    setOptionalParams(
      { ...registerAgentFormValues.optionalParams },
      registerAgentFormValues.operatingSystem as tOperatingSystem,
    );
    setInstallCommandWasCopied(false);
    setStartCommandWasCopied(false);
  }, [registerAgentFormValues]);

  useEffect(() => {
    setInstallCommandStepStatus(
      getAgentCommandsStepStatus(
        form.fields,
        installCommandWasCopied,
        enrollmentTokenIsMissing,
      ),
    );
  }, [installCommandWasCopied]);

  useEffect(() => {
    setStartCommandStepStatus(
      getAgentCommandsStepStatus(
        form.fields,
        startCommandWasCopied,
        enrollmentTokenIsMissing,
      ),
    );
  }, [startCommandWasCopied]);

  /* The server returns a generated token once, so leaving before it, or the
  command that carries it, is copied loses it. */
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  useLeaveGuard(
    enrollmentToken?.source === 'generated' &&
      enrollmentToken.token !== copiedToken,
    i18n.translate(
      'wazuh.endpointsSummary.registerAgentSteps.tokenNotCopiedLeaveMessage',
      {
        defaultMessage:
          'The enrollment token was not copied and cannot be retrieved again. Are you sure you want to leave?',
      },
    ),
  );

  const showsInstallCommand = showCommandsSections(
    form.fields,
    enrollmentTokenIsMissing,
  );
  const installCommandSecret: tCommandSecret | undefined =
    registerAgentFormValues.optionalParams.enrollmentToken
      ? 'enrollmentToken'
      : undefined;

  const enrollmentTokenRequiredDescription = (
    <p>
      <FormattedMessage
        id='wazuh.endpointsSummary.registerAgentSteps.enrollmentTokenRequiredDescription'
        defaultMessage='The agent is installed with an enrollment token. Generating one requires the {permission} permission. You can also paste a stored token in {existingTokenTab}.'
        values={{
          permission: <EuiCode>enrollment_token:create</EuiCode>,
          existingTokenTab: (
            <strong>
              {i18n.translate(
                'wazuh.endpointsSummary.registerAgentSteps.existingTokenTabName',
                {
                  defaultMessage: 'Use an existing token',
                },
              )}
            </strong>
          ),
        }}
      />
    </p>
  );

  const registerAgentFormSteps = [
    {
      title: i18n.translate(
        'wazuh.endpointsSummary.registerAgentSteps.osSelectionTitle',
        {
          defaultMessage:
            'Select the package to download and install on your system:',
        },
      ),
      children: osCard,
      status: getOSSelectorStepStatus(form.fields),
    },
    {
      title: i18n.translate(
        'wazuh.endpointsSummary.registerAgentSteps.serverAddressTitle',
        {
          defaultMessage: 'Server address:',
        },
      ),
      children: (
        <ServerAddress
          formFields={{
            serverAddress: form.fields.serverAddress,
            serverPort: form.fields.serverPort,
            serverPath: form.fields.serverPath,
          }}
          certificateNames={certificateNames}
        />
      ),
      status: getServerAddressStepStatus(form.fields),
    },
    /* Shown even without the permission to mint: a stored token needs none. */
    {
      title: i18n.translate(
        'wazuh.endpointsSummary.registerAgentSteps.enrollmentTokenTitle',
        {
          defaultMessage: 'Enrollment token:',
        },
      ),
      children: (
        <EnrollmentTokenInput
          formFields={form.fields}
          enrollmentToken={enrollmentToken}
          onEnrollmentTokenChange={onEnrollmentTokenChange}
          canCreateEnrollmentToken={canCreateEnrollmentToken}
          certificateNames={certificateNames}
          onTokenCopied={setCopiedToken}
        />
      ),
      status: getEnrollmentTokenStepStatus(
        form.fields,
        Boolean(enrollmentToken),
      ),
    },
    {
      title: i18n.translate(
        'wazuh.endpointsSummary.registerAgentSteps.optionalSettingsTitle',
        {
          defaultMessage: 'Optional settings:',
        },
      ),
      children: <OptionalsInputs formFields={form.fields} />,
      status: getOptionalParameterStepStatus(
        form.fields,
        installCommandWasCopied,
      ),
    },
    {
      title: showsLocalInstallCommand
        ? i18n.translate(
            'wazuh.endpointsSummary.registerAgentSteps.localInstallCommandTitle',
            {
              defaultMessage:
                'Run the following command to install the agent from the package on the endpoint:',
            },
          )
        : i18n.translate(
            'wazuh.endpointsSummary.registerAgentSteps.installCommandTitle',
            {
              defaultMessage:
                'Run the following commands to download and install the agent:',
            },
          ),
      children: enrollmentTokenUnavailable ? (
        <EuiCallOut
          color='warning'
          title={i18n.translate(
            'wazuh.endpointsSummary.registerAgentSteps.installCommandHiddenTitle',
            {
              defaultMessage: 'Deployment commands hidden',
            },
          )}
          iconType='iInCircle'
          data-test-subj='registerAgentInstallCommandHidden'
        >
          {enrollmentTokenRequiredDescription}
        </EuiCallOut>
      ) : (
        <>
          {missingStepsName?.length ? (
            <EuiCallOut
              color='warning'
              title={missingStepsMessage}
              iconType='iInCircle'
            />
          ) : null}
          {invalidFieldsName?.length ? (
            <EuiCallOut
              color='danger'
              title={invalidFieldsMessage}
              iconType='iInCircle'
              style={{ marginTop: '1rem' }}
            />
          ) : null}
          {!missingStepsName?.length && !invalidFieldsName?.length ? (
            <>
              <OsCommandWarning
                os={registerAgentFormValues.operatingSystem.name}
              />
              {showsInstallCommand ? (
                <InstallCommandOptions
                  secret={installCommandSecret}
                  showSecret={showInstallCommandSecret}
                  onShowSecretChange={setShowInstallCommandSecret}
                  localPackage={
                    localInstallCommand
                      ? {
                          enabled: usesLocalPackage,
                          onChange: enabled => {
                            setUsesLocalPackage(enabled);
                            setInstallCommandWasCopied(false);
                          },
                        }
                      : undefined
                  }
                />
              ) : null}
              <CommandOutput
                commandText={
                  showsLocalInstallCommand
                    ? localInstallCommand
                    : installCommand
                }
                showCommand={showsInstallCommand}
                os={registerAgentFormValues.operatingSystem.name}
                onCopy={() => {
                  setInstallCommandWasCopied(true);
                  setCopiedToken(enrollmentToken?.token ?? null);
                }}
                enrollmentToken={
                  registerAgentFormValues.optionalParams.enrollmentToken
                }
                showSecret={showInstallCommandSecret}
              />
              {showsInstallCommand && installCommandSecret ? (
                <EuiText
                  size='xs'
                  color='subdued'
                  data-test-subj='registerAgentShellHistoryNote'
                >
                  <FormattedMessage
                    id='wazuh.endpointsSummary.registerAgentSteps.shellHistoryNote'
                    defaultMessage='The shell saves the command you run, with the enrollment token, in its history. To keep the token out of it, install the agent without the deployment variables and enroll it from a token file. {docsLink}'
                    values={{
                      docsLink: (
                        <EuiLink
                          href={webDocumentationLink(
                            DOCS_PATHS.agentInstallationGuide,
                          )}
                          target='_blank'
                          rel='noopener noreferrer'
                          external
                        >
                          {i18n.translate(
                            'wazuh.endpointsSummary.registerAgentSteps.shellHistoryNoteDocsLink',
                            { defaultMessage: 'Agent installation guide' },
                          )}
                        </EuiLink>
                      ),
                    }}
                  />
                </EuiText>
              ) : null}
              {showsInstallCommand && showsLocalInstallCommand ? (
                <LocalPackageCallout
                  packageName={packageName}
                  urlPackage={urlPackage}
                  keyUrl={localPackageKeyUrl}
                />
              ) : null}
            </>
          ) : null}
        </>
      ),
      status: installCommandStepStatus,
    },
    {
      title: i18n.translate(
        'wazuh.endpointsSummary.registerAgentSteps.startCommandTitle',
        {
          defaultMessage: 'Start the agent:',
        },
      ),
      children: enrollmentTokenUnavailable ? (
        <EuiCallOut
          color='warning'
          title={i18n.translate(
            'wazuh.endpointsSummary.registerAgentSteps.startCommandHiddenTitle',
            {
              defaultMessage: 'Start command hidden',
            },
          )}
          iconType='iInCircle'
          data-test-subj='registerAgentStartCommandHidden'
        >
          {enrollmentTokenRequiredDescription}
        </EuiCallOut>
      ) : (
        <>
          {missingStepsName?.length ? (
            <EuiCallOut
              color='warning'
              title={missingStepsMessage}
              iconType='iInCircle'
            />
          ) : null}
          {invalidFieldsName?.length ? (
            <EuiCallOut
              color='danger'
              title={invalidFieldsMessage}
              iconType='iInCircle'
              style={{ marginTop: '1rem' }}
            />
          ) : null}
          {!missingStepsName?.length && !invalidFieldsName?.length ? (
            <CommandOutput
              commandText={startCommand}
              showCommand={showCommandsSections(
                form.fields,
                enrollmentTokenIsMissing,
              )}
              os={registerAgentFormValues.operatingSystem.name}
              onCopy={() => setStartCommandWasCopied(true)}
            />
          ) : null}
        </>
      ),
      status: startCommandStepStatus,
    },
    {
      title: i18n.translate(
        'wazuh.endpointsSummary.registerAgentSteps.verifyConnectionTitle',
        {
          defaultMessage: 'Go to endpoints to verify the agent connection:',
        },
      ),
      children: (
        <EuiButton
          color='primary'
          fill
          onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
            e.preventDefault();
            NavigationService.getInstance().navigate(
              `/${SECTIONS.AGENTS_PREVIEW}`,
            );
          }}
          // This shows the link preview on hover,
          href={NavigationService.getInstance().getUrlForApp(
            endpointSummary.id,
            {
              path: `#/${SECTIONS.AGENTS_PREVIEW}`,
            },
          )}
          aria-label={i18n.translate(
            'wazuh.endpointsSummary.registerAgentSteps.backToAgentListAriaLabel',
            {
              defaultMessage: 'Open {appLabel}',
              values: { appLabel: endpointSummary.breadcrumbLabel },
            },
          )}
        >
          {i18n.translate(
            'wazuh.endpointsSummary.registerAgentSteps.backToAgentList',
            {
              defaultMessage: 'Back to agent list',
            },
          )}
        </EuiButton>
      ),
      status: startCommandStepStatus === 'complete' ? 'current' : 'disabled',
    },
  ];

  return <EuiSteps steps={registerAgentFormSteps} />;
};
