import React, { useEffect, useRef, useState } from 'react';
import {
  EuiBadge,
  EuiButton,
  EuiButtonEmpty,
  EuiCallOut,
  EuiCode,
  EuiFlexGroup,
  EuiFlexItem,
  EuiPanel,
  EuiPopover,
  EuiSpacer,
  EuiButtonIcon,
  EuiIcon,
  EuiLink,
  EuiStepsHorizontal,
  EuiText,
  EuiTitle,
} from '@elastic/eui';
import { i18n } from '@osd/i18n';
import { FormattedMessage } from '@osd/i18n/react';
import { AdvancedOptionsSlot } from '../../components/advanced-options/advanced-options';
import './steps.scss';
import {
  OPERATING_SYSTEMS_OPTIONS,
  TOKEN_REQUEST_FIELD_IN_USE,
  getServerEndpointInUse,
  SERVER_ADDRESS_DESCRIPTION,
  ENROLLMENT_TOKEN_DESCRIPTION,
  OPTIONAL_SETTINGS_DESCRIPTION,
} from '../../utils/register-agent-data';
import {
  IParseRegisterFormValues,
  getRegisterAgentFormValues,
  parseRegisterAgentFormValues,
} from '../../services/register-agent-services';

import { useRegisterAgentCommands } from '../../hooks/use-register-agent-commands';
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
  getOSSelectorStepStatus,
  getServerAddressStepStatus,
  showCommandsSections,
  getIncompleteSteps,
  getInvalidFields,
  tFormFieldsLabel,
  tFormStepsLabel,
} from '../../services/register-agent-steps-status-services';
import OsCommandWarning from '../../components/command-output/os-warning';
import { endpointSummary } from '../../../../../utils/applications';
import { SECTIONS } from '../../../../../sections';
import NavigationService from '../../../../../react-services/navigation-service';
import { formatUIDate } from '../../../../../react-services/time-service';

/* The step and field labels are internal keys the status services return; the
names shown in the warning callouts are looked up here. */
const STEP_LABELS: Record<tFormStepsLabel, string> = {
  [tFormStepsLabel.operatingSystemSelection]: i18n.translate(
    'wazuh.endpointsSummary.registerAgentSteps.stepLabels.operatingSystem',
    { defaultMessage: 'operating system' },
  ),
  [tFormStepsLabel.serverAddress]: i18n.translate(
    'wazuh.endpointsSummary.registerAgentSteps.stepLabels.serverAddress',
    { defaultMessage: 'server address' },
  ),
  [tFormStepsLabel.enrollmentToken]: i18n.translate(
    'wazuh.endpointsSummary.registerAgentSteps.stepLabels.enrollmentToken',
    { defaultMessage: 'enrollment token' },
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

/* Joins the labels into one list, leaving the conjunction and the word order to
the translation. */
const joinLabels = (labels: string[]): string =>
  labels.reduce((previous, next) =>
    i18n.translate(
      'wazuh.endpointsSummary.registerAgentSteps.labelListConjunction',
      {
        defaultMessage: '{previous} and {next}',
        values: { previous, next },
      },
    ),
  );

/* The wizard steps, in order. Only one is open at a time. */
const PACKAGE = 0;
const SERVER_ADDRESS = 1;
const ENROLLMENT_TOKEN = 2;
const OPTIONAL_SETTINGS = 3;
const COMMANDS = 4;

const STEP_TITLES = [
  i18n.translate('wazuh.endpointsSummary.registerAgentSteps.packageStep', {
    defaultMessage: 'Package',
  }),
  i18n.translate(
    'wazuh.endpointsSummary.registerAgentSteps.serverAddressStep',
    { defaultMessage: 'Server address' },
  ),
  i18n.translate(
    'wazuh.endpointsSummary.registerAgentSteps.enrollmentTokenStep',
    { defaultMessage: 'Enrollment token' },
  ),
  i18n.translate(
    'wazuh.endpointsSummary.registerAgentSteps.optionalSettingsStep',
    { defaultMessage: 'Optional settings' },
  ),
  i18n.translate('wazuh.endpointsSummary.registerAgentSteps.commandsStep', {
    defaultMessage: 'Install and start',
  }),
];

/* What each step is for, shown in the popover of its title. */
const STEP_DESCRIPTIONS = [
  i18n.translate(
    'wazuh.endpointsSummary.registerAgentSteps.osSelectionDescription',
    {
      defaultMessage:
        'Select the package to download and install on your system.',
    },
  ),
  SERVER_ADDRESS_DESCRIPTION,
  ENROLLMENT_TOKEN_DESCRIPTION,
  OPTIONAL_SETTINGS_DESCRIPTION,
  i18n.translate(
    'wazuh.endpointsSummary.registerAgentSteps.commandsDescription',
    {
      defaultMessage:
        'Run these commands on the endpoint to install and start the agent. They are built from the previous steps and need an enrollment token.',
    },
  ),
];

const StepInfo = ({ step }: { step: number }) => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <EuiPopover
      button={
        <EuiButtonIcon
          iconType='iInCircle'
          color='text'
          onClick={() => setIsOpen(open => !open)}
          aria-label={i18n.translate(
            'wazuh.endpointsSummary.registerAgentSteps.stepInfoAriaLabel',
            {
              defaultMessage: 'About {step}',
              values: { step: STEP_TITLES[step] },
            },
          )}
          data-test-subj={`registerAgentStepInfo${step + 1}`}
        />
      }
      isOpen={isOpen}
      closePopover={() => setIsOpen(false)}
      anchorPosition='rightCenter'
    >
      <EuiText size='s' style={{ maxWidth: 400 }}>
        {STEP_DESCRIPTIONS[step]}
      </EuiText>
    </EuiPopover>
  );
};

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
  /* The open step, and the furthest one the operator has reached. A reached
  step can be opened again from its summary, and keeps its values. */
  const [openStep, setOpenStep] = useState(PACKAGE);
  /* Where the open step's Advanced options button goes, beside its title. */
  const [headerSlot, setHeaderSlot] = useState<HTMLElement | null>(null);
  const [reachedStep, setReachedStep] = useState(PACKAGE);
  /* The control that changes the step is hidden with it, so the focus moves to
  the title of the step that opens. */
  const openStepTitle = useRef<HTMLHeadingElement>(null);
  const previousOpenStep = useRef(openStep);
  useEffect(() => {
    if (previousOpenStep.current !== openStep) {
      previousOpenStep.current = openStep;
      openStepTitle.current?.focus();
    }
  }, [openStep]);

  const missingStepsMessage = missingStepsName?.length
    ? i18n.translate(
        'wazuh.endpointsSummary.registerAgentSteps.missingStepsWarning',
        {
          defaultMessage: 'Please select the {steps}.',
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
  }, [registerAgentFormValues]);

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

  const commandsWarnings = (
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
    </>
  );
  const commandsAreBlocked =
    missingStepsName?.length > 0 || invalidFieldsName?.length > 0;

  const commandTitle = (title: string) => (
    <>
      <EuiTitle size='xs'>
        <h4>{title}</h4>
      </EuiTitle>
      <EuiSpacer size='s' />
    </>
  );

  const commandsContent = (
    <>
      {commandTitle(
        showsLocalInstallCommand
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
      )}
      {enrollmentTokenUnavailable ? (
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
      ) : commandsAreBlocked ? (
        commandsWarnings
      ) : (
        <>
          <OsCommandWarning os={registerAgentFormValues.operatingSystem.name} />
          {showsInstallCommand ? (
            <InstallCommandOptions
              secret={installCommandSecret}
              showSecret={showInstallCommandSecret}
              onShowSecretChange={setShowInstallCommandSecret}
              localPackage={
                localInstallCommand
                  ? {
                      enabled: usesLocalPackage,
                      onChange: setUsesLocalPackage,
                    }
                  : undefined
              }
            />
          ) : null}
          <CommandOutput
            commandText={
              showsLocalInstallCommand ? localInstallCommand : installCommand
            }
            showCommand={showsInstallCommand}
            os={registerAgentFormValues.operatingSystem.name}
            enrollmentToken={
              registerAgentFormValues.optionalParams.enrollmentToken
            }
            showSecret={showInstallCommandSecret}
          />
          {showsInstallCommand && showsLocalInstallCommand ? (
            <LocalPackageCallout
              packageName={packageName}
              urlPackage={urlPackage}
              keyUrl={localPackageKeyUrl}
            />
          ) : null}
        </>
      )}
      <EuiSpacer size='m' />
      {commandTitle(
        i18n.translate(
          'wazuh.endpointsSummary.registerAgentSteps.startCommandTitle',
          {
            defaultMessage: 'Start the agent:',
          },
        ),
      )}
      {enrollmentTokenUnavailable ? (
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
      ) : commandsAreBlocked ? (
        commandsWarnings
      ) : (
        <CommandOutput
          commandText={startCommand}
          showCommand={showsInstallCommand}
          os={registerAgentFormValues.operatingSystem.name}
        />
      )}
      <EuiSpacer size='m' />
      {commandTitle(
        i18n.translate(
          'wazuh.endpointsSummary.registerAgentSteps.verifyConnectionTitle',
          {
            defaultMessage: 'Go to endpoints to verify the agent connection:',
          },
        ),
      )}
      <EuiButton
        color='primary'
        onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
          e.preventDefault();
          NavigationService.getInstance().navigate(
            `/${SECTIONS.AGENTS_PREVIEW}`,
          );
        }}
        // This shows the link preview on hover,
        href={NavigationService.getInstance().getUrlForApp(endpointSummary.id, {
          path: `#/${SECTIONS.AGENTS_PREVIEW}`,
        })}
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
    </>
  );

  const { fields } = form;
  /* An invalid mint option withholds the commands even with a token already
  generated, so it is fixed in its own step. */
  const tokenOptionsHaveErrors =
    enrollmentToken?.source === 'generated' &&
    Object.keys(TOKEN_REQUEST_FIELD_IN_USE).some(name =>
      Boolean(fields[name]?.error),
    );
  const stepIsComplete = [
    getOSSelectorStepStatus(fields) === 'complete',
    getServerAddressStepStatus(fields) === 'complete',
    Boolean(enrollmentToken) && !tokenOptionsHaveErrors,
    !fields.agentName?.error && !fields.agentGroups?.error,
    showsInstallCommand,
  ];
  /* A step can be opened once it was reached and every step it builds on is
  complete. Optional settings never blocks the commands: they are built with
  its defaults. */
  const stepCanOpen = (step: number) =>
    step <= reachedStep &&
    stepIsComplete
      .slice(PACKAGE, Math.min(step, OPTIONAL_SETTINGS))
      .every(Boolean);

  const openStepAt = (step: number) => {
    setReachedStep(reached => Math.max(reached, step));
    setOpenStep(step);
  };

  /* The first time through, every step leads to the next one. Once the
  commands were reached, finishing an edit goes back to them, through any step
  the edit left incomplete. */
  const continueFrom = (step: number) => {
    if (reachedStep >= COMMANDS) {
      const incomplete = [
        SERVER_ADDRESS,
        ENROLLMENT_TOKEN,
        OPTIONAL_SETTINGS,
      ].find(next => next > step && !stepIsComplete[next]);
      openStepAt(incomplete ?? COMMANDS);
    } else {
      openStepAt(step + 1);
    }
  };

  const resetOptionalSettings = () => {
    for (const name of ['agentGroups', 'agentName', 'sslVerification']) {
      const field = fields[name];
      field?.onChange({
        target: { value: field.initialValue, checked: field.initialValue },
      });
    }
  };

  const operatingSystem = OPERATING_SYSTEMS_OPTIONS.find(os =>
    os.architecture.includes(fields.operatingSystemSelection?.value),
  );
  const selectedGroups: string[] = (fields.agentGroups?.value ?? []).map(
    (group: { label?: string } | string) =>
      typeof group === 'string' ? group : group.label ?? '',
  );

  /* The one line a reached step folds into, with what it set apart from the
  defaults. */
  const stepSummaries: { text: string; badges: string[] }[] = [
    {
      text: operatingSystem
        ? i18n.translate(
            'wazuh.endpointsSummary.registerAgentSteps.packageSummary',
            {
              defaultMessage: '{os} · {architecture}',
              values: {
                os: operatingSystem.label,
                architecture: fields.operatingSystemSelection.value,
              },
            },
          )
        : '',
      badges: [],
    },
    {
      text: String(fields.serverAddress?.value ?? ''),
      badges: getServerEndpointInUse(
        fields.serverPort?.value,
        fields.serverPath?.value,
      ),
    },
    {
      text:
        enrollmentToken?.source === 'generated'
          ? i18n.translate(
              'wazuh.endpointsSummary.registerAgentSteps.tokenGeneratedSummary',
              {
                defaultMessage: 'Generated · valid until {expiration}',
                values: { expiration: formatUIDate(enrollmentToken.expires) },
              },
            )
          : enrollmentToken?.source === 'existing'
          ? i18n.translate(
              'wazuh.endpointsSummary.registerAgentSteps.tokenExistingSummary',
              { defaultMessage: 'Existing token' },
            )
          : i18n.translate(
              'wazuh.endpointsSummary.registerAgentSteps.tokenMissingSummary',
              { defaultMessage: 'No token yet' },
            ),
      badges:
        enrollmentToken?.source === 'generated'
          ? enrollmentToken.inUse ?? []
          : [],
    },
    {
      text:
        selectedGroups.length ||
        fields.agentName?.value ||
        !fields.sslVerification?.value
          ? ''
          : i18n.translate(
              'wazuh.endpointsSummary.registerAgentSteps.optionalDefaultsSummary',
              { defaultMessage: 'Default settings' },
            ),
      badges: [
        ...selectedGroups.map(group =>
          i18n.translate(
            'wazuh.endpointsSummary.registerAgentSteps.groupSummary',
            { defaultMessage: 'Group: {group}', values: { group } },
          ),
        ),
        fields.agentName?.value
          ? i18n.translate(
              'wazuh.endpointsSummary.registerAgentSteps.agentNameSummary',
              {
                defaultMessage: 'Agent name: {name}',
                values: { name: fields.agentName.value },
              },
            )
          : '',
        fields.sslVerification?.value
          ? ''
          : i18n.translate(
              'wazuh.endpointsSummary.registerAgentSteps.sslVerificationOffSummary',
              { defaultMessage: 'Certificate verification off' },
            ),
      ].filter(Boolean),
    },
    {
      text: showsInstallCommand
        ? i18n.translate(
            'wazuh.endpointsSummary.registerAgentSteps.commandsReadySummary',
            {
              defaultMessage: 'Commands ready. They update with your changes.',
            },
          )
        : i18n.translate(
            'wazuh.endpointsSummary.registerAgentSteps.commandsBlockedSummary',
            {
              defaultMessage:
                'Commands hidden until the fields with errors are fixed.',
            },
          ),
      badges: [],
    },
  ];

  const stepContents = [
    <React.Fragment key='package'>{osCard}</React.Fragment>,
    <ServerAddress
      key='serverAddress'
      formFields={{
        serverAddress: fields.serverAddress,
        serverPort: fields.serverPort,
        serverPath: fields.serverPath,
      }}
      certificateNames={certificateNames}
    />,
    /* Shown even without the permission to mint: a stored token needs none. */
    <EnrollmentTokenInput
      key='enrollmentToken'
      formFields={fields}
      enrollmentToken={enrollmentToken}
      onEnrollmentTokenChange={onEnrollmentTokenChange}
      canCreateEnrollmentToken={canCreateEnrollmentToken}
    />,
    <OptionalsInputs key='optionalSettings' formFields={fields} />,
    <React.Fragment key='commands'>{commandsContent}</React.Fragment>,
  ];

  const continueLabel = i18n.translate(
    'wazuh.endpointsSummary.registerAgentSteps.continueButton',
    { defaultMessage: 'Continue' },
  );
  const backLabel = i18n.translate(
    'wazuh.endpointsSummary.registerAgentSteps.backButton',
    { defaultMessage: 'Back' },
  );

  const stepActions = (step: number) => (
    <>
      <EuiSpacer size='l' />
      <EuiFlexGroup gutterSize='s' alignItems='center' responsive={false} wrap>
        {step < COMMANDS ? (
          <EuiFlexItem grow={false}>
            <EuiButton
              fill
              isDisabled={!stepIsComplete[step]}
              onClick={() => continueFrom(step)}
              data-test-subj='registerAgentContinueButton'
            >
              {continueLabel}
            </EuiButton>
          </EuiFlexItem>
        ) : null}
        {step > PACKAGE ? (
          <EuiFlexItem grow={false}>
            <EuiButtonEmpty onClick={() => setOpenStep(step - 1)}>
              {backLabel}
            </EuiButtonEmpty>
          </EuiFlexItem>
        ) : null}
        {step === OPTIONAL_SETTINGS ? (
          <EuiFlexItem grow={false}>
            <EuiButtonEmpty onClick={resetOptionalSettings}>
              {i18n.translate(
                'wazuh.endpointsSummary.registerAgentSteps.resetOptionalSettings',
                { defaultMessage: 'Reset to defaults' },
              )}
            </EuiButtonEmpty>
          </EuiFlexItem>
        ) : null}
      </EuiFlexGroup>
    </>
  );

  /* The folded line of a step that is not open: its summary and an Edit
  button once it can be opened. */
  const stepHeader = (step: number) => {
    const isOpen = step === openStep;
    const canOpen = stepCanOpen(step);
    const isDone = canOpen && !isOpen && stepIsComplete[step];
    const stepNumberStatus = isOpen
      ? undefined
      : isDone && step !== COMMANDS
      ? 'complete'
      : canOpen
      ? undefined
      : 'disabled';
    const summary = stepSummaries[step];
    return (
      <EuiFlexGroup gutterSize='m' alignItems='center' responsive={false} wrap>
        <EuiFlexItem grow={false}>
          {/* `EuiStepNumber` is not exported by this EUI version, so its
          markup is used. */}
          <span
            className={`euiStepNumber${
              stepNumberStatus ? ` euiStepNumber--${stepNumberStatus}` : ''
            }`}
          >
            {stepNumberStatus === 'complete' ? (
              <EuiIcon
                type='check'
                className='euiStepNumber__icon'
                size='s'
                aria-label={i18n.translate(
                  'wazuh.endpointsSummary.registerAgentSteps.stepCompleteAriaLabel',
                  {
                    defaultMessage: 'Step {step} is complete',
                    values: { step: step + 1 },
                  },
                )}
              />
            ) : (
              step + 1
            )}
          </span>
        </EuiFlexItem>
        <EuiFlexItem grow={false} className='registerAgentStepTitle'>
          <EuiFlexGroup gutterSize='xs' alignItems='center' responsive={false}>
            <EuiFlexItem grow={false}>
              <EuiTitle size='xs'>
                <h3 ref={isOpen ? openStepTitle : undefined} tabIndex={-1}>
                  {/* The title opens the step, like its Edit button. */}
                  {!isOpen && canOpen ? (
                    <EuiLink
                      color='text'
                      onClick={() => setOpenStep(step)}
                      data-test-subj={`registerAgentStepTitle${step + 1}`}
                    >
                      {STEP_TITLES[step]}
                    </EuiLink>
                  ) : (
                    STEP_TITLES[step]
                  )}
                </h3>
              </EuiTitle>
            </EuiFlexItem>
            <EuiFlexItem grow={false}>
              <StepInfo step={step} />
            </EuiFlexItem>
          </EuiFlexGroup>
        </EuiFlexItem>
        {isOpen || !canOpen ? null : (
          <EuiFlexItem>
            <EuiFlexGroup
              gutterSize='s'
              alignItems='center'
              responsive={false}
              wrap
            >
              <EuiFlexItem grow={false}>
                <EuiText size='s' color='subdued'>
                  {summary.text}
                </EuiText>
              </EuiFlexItem>
              {summary.badges.map(badge => (
                <EuiFlexItem grow={false} key={badge}>
                  <EuiBadge color='hollow'>{badge}</EuiBadge>
                </EuiFlexItem>
              ))}
            </EuiFlexGroup>
          </EuiFlexItem>
        )}
        {isOpen ? (
          <EuiFlexItem>
            <div
              ref={setHeaderSlot}
              data-test-subj='registerAgentStepHeaderActions'
            />
          </EuiFlexItem>
        ) : null}
        {!isOpen && canOpen ? (
          <EuiFlexItem grow={false}>
            <EuiButtonEmpty
              size='s'
              onClick={() => setOpenStep(step)}
              aria-label={i18n.translate(
                'wazuh.endpointsSummary.registerAgentSteps.editStepAriaLabel',
                {
                  defaultMessage: 'Edit {step}',
                  values: { step: STEP_TITLES[step] },
                },
              )}
              data-test-subj={`registerAgentEditStep${step + 1}`}
            >
              {step === COMMANDS
                ? i18n.translate(
                    'wazuh.endpointsSummary.registerAgentSteps.showCommandsButton',
                    { defaultMessage: 'Show commands' },
                  )
                : i18n.translate(
                    'wazuh.endpointsSummary.registerAgentSteps.editButton',
                    { defaultMessage: 'Edit' },
                  )}
            </EuiButtonEmpty>
          </EuiFlexItem>
        ) : null}
      </EuiFlexGroup>
    );
  };

  return (
    <>
      <EuiStepsHorizontal
        steps={STEP_TITLES.map((title, step) => ({
          title,
          isSelected: step === openStep,
          isComplete:
            step !== openStep &&
            step !== COMMANDS &&
            stepCanOpen(step) &&
            stepIsComplete[step],
          disabled: !stepCanOpen(step),
          onClick: () => setOpenStep(step),
        }))}
      />
      <EuiSpacer size='m' />
      {stepContents.map((content, step) => (
        <EuiPanel
          key={STEP_TITLES[step]}
          paddingSize='m'
          hasShadow={false}
          hasBorder
          className={`registerAgentStep${
            step === openStep ? ' registerAgentStep--open' : ''
          }`}
          data-test-subj={`registerAgentStep${step + 1}`}
        >
          {stepHeader(step)}
          {/* Every step stays mounted, so a folded one keeps what was typed and
          the state of its inputs, such as a generated token. */}
          <div hidden={step !== openStep}>
            <EuiSpacer size='m' />
            <AdvancedOptionsSlot.Provider
              value={step === openStep ? headerSlot : null}
            >
              {content}
            </AdvancedOptionsSlot.Provider>
            {stepActions(step)}
          </div>
        </EuiPanel>
      ))}
    </>
  );
};
