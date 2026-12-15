import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import { Steps } from './steps';
import { UseFormReturn } from '../../../../common/form/types';
import { EnrollmentToken } from '../../interfaces/types';

jest.mock('../../../../../kibana-services', () => ({
  ...(jest.requireActual('../../../../../kibana-services') as object),
  getWazuhStage: () => '',
  isWazuhPreRelease: () => false,
  getUiSettings: () => ({ get: () => false }),
}));

jest.mock('../../../../../utils/applications', () => ({
  endpointSummary: { id: 'endpoints-summary', breadcrumbLabel: 'Endpoints' },
}));

jest.mock('../../../../../react-services/navigation-service', () => ({
  __esModule: true,
  default: {
    getInstance: () => ({ navigate: jest.fn(), getUrlForApp: () => '' }),
  },
}));

/* The inputs of the other steps are covered by their own tests. */
jest.mock(
  '../../components/enrollment-token/enrollment-token',
  () => () => null,
);
jest.mock('../../components/server-address/server-address', () => () => null);
jest.mock('../../hooks/use-leave-guard', () => ({ useLeaveGuard: jest.fn() }));
jest.mock(
  '../../components/optionals-inputs/optionals-inputs',
  () => () => null,
);
jest.mock('../../components/command-output/command-output', () => {
  const CommandOutput = ({
    commandText,
    showCommand,
  }: {
    commandText: string;
    showCommand: boolean;
  }) =>
    showCommand ? (
      <pre data-test-subj='commandOutput'>{commandText}</pre>
    ) : null;
  return CommandOutput;
});

const field = (value: unknown) =>
  ({ value, error: null, onChange: jest.fn() } as unknown);

const form = {
  fields: {
    operatingSystemSelection: field('DEB amd64'),
    serverAddress: field('manager.example.com'),
    serverPort: field(''),
    serverPath: field(''),
    existingEnrollmentToken: field(''),
    enrollmentTokenTtl: field(''),
    enrollmentTokenMaxUses: field(''),
    enrollmentTokenDescription: field(''),
    agentName: field(''),
    sslVerification: field(true),
    agentGroups: field([]),
  },
} as unknown as UseFormReturn;

const commandOutputs = (container: HTMLElement) =>
  container.querySelectorAll('[data-test-subj="commandOutput"]');

const renderSteps = ({
  canCreateEnrollmentToken,
  enrollmentToken,
}: {
  canCreateEnrollmentToken: boolean;
  enrollmentToken: EnrollmentToken | null;
}) =>
  render(
    <Steps
      form={form}
      osCard={<div />}
      canCreateEnrollmentToken={canCreateEnrollmentToken}
      enrollmentToken={enrollmentToken}
      onEnrollmentTokenChange={jest.fn()}
      certificateNames={[]}
    />,
  );

describe('Steps', () => {
  it('hides the commands and names both ways to get a token when the user cannot mint one', () => {
    const { container } = renderSteps({
      canCreateEnrollmentToken: false,
      enrollmentToken: null,
    });

    expect(commandOutputs(container)).toHaveLength(0);
    for (const testSubj of [
      'registerAgentInstallCommandHidden',
      'registerAgentStartCommandHidden',
    ]) {
      const callout = container.querySelector(`[data-test-subj="${testSubj}"]`);
      expect(callout).toHaveTextContent('enrollment_token:create');
      expect(callout).toHaveTextContent('Use an existing token');
    }
  });

  it('hides the commands until a token is generated', () => {
    const { container } = renderSteps({
      canCreateEnrollmentToken: true,
      enrollmentToken: null,
    });

    expect(commandOutputs(container)).toHaveLength(0);
    expect(
      screen.queryByText(/Deployment commands hidden/),
    ).not.toBeInTheDocument();
  });

  it('shows the token command once a stored token is pasted', () => {
    const { container } = renderSteps({
      canCreateEnrollmentToken: false,
      enrollmentToken: { source: 'existing', token: 'eyJ2ZXIiOjEs' },
    });

    const [installCommand, startCommand] = commandOutputs(container);
    expect(startCommand).toBeDefined();
    expect(installCommand).toHaveTextContent(
      "WAZUH_ENROLLMENT_TOKEN='eyJ2ZXIiOjEs'",
    );
    expect(installCommand.textContent).not.toMatch(
      /WAZUH_MANAGER_ENDPOINT|WAZUH_REGISTRATION_PASSWORD/,
    );
    expect(
      container.querySelector(
        '[data-test-subj="registerAgentShellHistoryNote"]',
      ),
    ).toHaveTextContent('in its history');
    expect(
      screen.queryByText(/Deployment commands hidden/),
    ).not.toBeInTheDocument();
  });
});
