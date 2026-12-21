import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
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
/* Renders only the step's Advanced options, to see where its button goes. */
jest.mock('../../components/server-address/server-address', () => () => {
  const { createElement } = jest.requireActual('react');
  const AdvancedOptions = jest.requireActual(
    '../../components/advanced-options/advanced-options',
  ).default;
  return createElement(AdvancedOptions, {
    stepTitle: 'Server address',
    fields: [],
    inUse: [],
    children: null,
  });
});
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
  fields = {},
}: {
  canCreateEnrollmentToken: boolean;
  enrollmentToken: EnrollmentToken | null;
  fields?: Record<string, unknown>;
}) =>
  render(
    <Steps
      form={{ ...form, fields: { ...form.fields, ...fields } } as UseFormReturn}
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
      screen.queryByText(/Deployment commands hidden/),
    ).not.toBeInTheDocument();
  });

  describe('one step open at a time', () => {
    const step = (container: HTMLElement, number: number) =>
      container.querySelector(
        `[data-test-subj="registerAgentStep${number}"]`,
      ) as HTMLElement;
    const isOpen = (container: HTMLElement, number: number) =>
      !step(container, number).querySelector('[hidden]');
    const continueFrom = (container: HTMLElement, number: number) =>
      step(container, number).querySelector(
        '[data-test-subj="registerAgentContinueButton"]',
      ) as HTMLButtonElement;
    const storedToken: EnrollmentToken = {
      source: 'existing',
      token: 'eyJ2ZXIiOjEs',
    };

    it('opens only the package step at first', () => {
      const { container } = renderSteps({
        canCreateEnrollmentToken: true,
        enrollmentToken: null,
      });
      expect([1, 2, 3, 4, 5].map(number => isOpen(container, number))).toEqual([
        true,
        false,
        false,
        false,
        false,
      ]);
    });

    it('keeps Continue disabled until the step is complete', () => {
      const { container } = renderSteps({
        canCreateEnrollmentToken: true,
        enrollmentToken: null,
      });
      fireEvent.click(continueFrom(container, 1));
      fireEvent.click(continueFrom(container, 2));
      expect(isOpen(container, 3)).toBe(true);
      expect(continueFrom(container, 3)).toBeDisabled();
    });

    /* The commands are built with the defaults of optional settings, so the
    token step leads straight to them. */
    it('goes through the optional settings on to the commands', () => {
      const { container } = renderSteps({
        canCreateEnrollmentToken: true,
        enrollmentToken: storedToken,
      });
      fireEvent.click(continueFrom(container, 1));
      fireEvent.click(continueFrom(container, 2));
      fireEvent.click(continueFrom(container, 3));
      expect(isOpen(container, 4)).toBe(true);

      fireEvent.click(continueFrom(container, 4));
      expect(isOpen(container, 5)).toBe(true);
      expect(isOpen(container, 4)).toBe(false);
      expect(step(container, 4)).toHaveTextContent('Default settings');
      expect(step(container, 2)).toHaveTextContent('manager.example.com');
      expect(step(container, 3)).toHaveTextContent('Existing token');
    });

    it('folds the commands while an earlier step is edited and returns to them', () => {
      const { container } = renderSteps({
        canCreateEnrollmentToken: true,
        enrollmentToken: storedToken,
      });
      [1, 2, 3, 4].forEach(number =>
        fireEvent.click(continueFrom(container, number)),
      );

      fireEvent.click(
        screen.getByRole('button', { name: 'Edit Server address' }),
      );
      expect(isOpen(container, 2)).toBe(true);
      expect(step(container, 5)).toHaveTextContent(
        'Commands ready. They update with your changes.',
      );

      fireEvent.click(continueFrom(container, 2));
      expect(isOpen(container, 5)).toBe(true);
    });

    it('lists the options a generated token was minted with', () => {
      const { container } = renderSteps({
        canCreateEnrollmentToken: true,
        enrollmentToken: {
          source: 'generated',
          token: 'abc',
          id: 'token-1',
          address: 'manager.example.com',
          expires: '2026-12-22T04:38:02Z',
          inUse: ['Lifetime: 7d'],
        },
      });
      [1, 2, 3].forEach(number =>
        fireEvent.click(continueFrom(container, number)),
      );
      expect(step(container, 3)).toHaveTextContent('Lifetime: 7d');
    });

    it('blocks the token step while an option of the generated token is invalid', () => {
      const { container } = renderSteps({
        canCreateEnrollmentToken: true,
        enrollmentToken: {
          source: 'generated',
          token: 'abc',
          id: 'token-1',
          address: 'manager.example.com',
          expires: '2026-12-22T04:38:02Z',
        },
        fields: {
          enrollmentTokenTtl: { value: 'banana', error: 'Invalid lifetime' },
        },
      });
      [1, 2].forEach(number =>
        fireEvent.click(continueFrom(container, number)),
      );
      expect(continueFrom(container, 3)).toBeDisabled();
    });

    it('does not call the commands ready while a field has an error', () => {
      const props = {
        form,
        osCard: <div />,
        canCreateEnrollmentToken: true,
        enrollmentToken: storedToken,
        onEnrollmentTokenChange: jest.fn(),
        certificateNames: [],
      };
      const { container, rerender } = render(<Steps {...props} />);
      [1, 2, 3, 4].forEach(number =>
        fireEvent.click(continueFrom(container, number)),
      );
      fireEvent.click(
        screen.getByRole('button', { name: 'Edit Optional settings' }),
      );
      expect(step(container, 5)).toHaveTextContent('Commands ready');

      const agentName = { value: 'a', error: 'Too short' };
      rerender(
        <Steps
          {...props}
          form={
            { ...form, fields: { ...form.fields, agentName } } as UseFormReturn
          }
        />,
      );
      expect(step(container, 5)).toHaveTextContent(
        'Commands hidden until the fields with errors are fixed.',
      );
    });

    it('moves the focus to the title of the step that opens', () => {
      const { container } = renderSteps({
        canCreateEnrollmentToken: true,
        enrollmentToken: null,
      });
      expect(document.body).toHaveFocus();

      fireEvent.click(continueFrom(container, 1));
      expect(
        screen.getByRole('heading', { name: 'Server address' }),
      ).toHaveFocus();
    });

    it('opens a step from its title', () => {
      const { container } = renderSteps({
        canCreateEnrollmentToken: true,
        enrollmentToken: null,
      });
      fireEvent.click(continueFrom(container, 1));
      expect(isOpen(container, 2)).toBe(true);

      fireEvent.click(screen.getByRole('button', { name: 'Package' }));
      expect(isOpen(container, 1)).toBe(true);
      expect(isOpen(container, 2)).toBe(false);
    });

    it('puts the Advanced options button of the open step beside its title', () => {
      const { container } = renderSteps({
        canCreateEnrollmentToken: true,
        enrollmentToken: null,
      });
      fireEvent.click(continueFrom(container, 1));

      const button = step(container, 2).querySelector(
        '[data-test-subj="registerAgentAdvancedOptionsButton"]',
      ) as HTMLElement;
      expect(
        button.closest('[data-test-subj="registerAgentStepHeaderActions"]'),
      ).not.toBeNull();

      /* Folded, the step keeps the button with its content. */
      fireEvent.click(continueFrom(container, 2));
      expect(
        step(container, 2)
          .querySelector('[hidden]')
          ?.querySelector(
            '[data-test-subj="registerAgentAdvancedOptionsButton"]',
          ),
      ).not.toBeNull();
    });

    it('explains a step in the popover of its title', () => {
      renderSteps({ canCreateEnrollmentToken: true, enrollmentToken: null });
      expect(
        screen.queryByText(/single endpoint built from an address/),
      ).not.toBeInTheDocument();

      fireEvent.click(
        screen.getByRole('button', { name: 'About Server address' }),
      );
      expect(
        screen.getByText(/single endpoint built from an address/),
      ).toBeInTheDocument();
    });
  });
});
