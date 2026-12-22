import React, { useState } from 'react';
import {
  act,
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import EnrollmentTokenInput from './enrollment-token';
import {
  createEnrollmentToken,
  getEnrollmentToken,
  getEnrollmentTokens,
  revokeEnrollmentToken,
} from '../../../../../services/enrollment-tokens';
import {
  EnhancedFieldConfiguration,
  UseFormReturn,
} from '../../../../common/form/types';
import { EnrollmentToken } from '../../interfaces/types';
import { getUiSettings } from '../../../../../kibana-services';

/* register-agent-data reads the theme from the UI settings when it is imported,
which the wizard's data module is pulled in by the component under test. The
token expiry is formatted with the dashboard's date format and time zone, set
here to a zone other than UTC so that the conversion shows. */
const mockAddSuccess = jest.fn();
jest.mock('../../../../../kibana-services', () => {
  const uiSettings: Record<string, unknown> = {
    dateFormat: 'MMM D, YYYY @ HH:mm:ss.SSS',
    'dateFormat:tz': 'America/New_York',
  };
  return {
    ...(jest.requireActual('../../../../../kibana-services') as object),
    getUiSettings: jest.fn().mockReturnValue({
      get: (key: string, defaultValue: unknown = false) =>
        uiSettings[key] ?? defaultValue,
      isOverridden: () => false,
    }),
    getToasts: () => ({ addSuccess: mockAddSuccess }),
  };
});

jest.mock('../../../../../services/enrollment-tokens', () => ({
  ...jest.requireActual('../../../../../services/enrollment-tokens/constants'),
  ...jest.requireActual(
    '../../../../../services/enrollment-tokens/decode-enrollment-token',
  ),
  createEnrollmentToken: jest.fn(),
  getEnrollmentToken: jest.fn(),
  getEnrollmentTokens: jest.fn(),
  revokeEnrollmentToken: jest.fn(),
}));

/* The confirmation modal and the permission check belong to the shared button;
here it is a plain button that confirms on click and exposes the modal body. */
jest.mock('../../../../common/buttons', () => ({
  WzButtonPermissionsModalConfirm: ({
    onConfirm,
    isDisabled,
    children,
    modalProps,
    permissions,
  }: {
    onConfirm: () => void;
    isDisabled?: boolean;
    children: React.ReactNode;
    modalProps?: { children?: React.ReactNode };
    permissions: unknown;
  }) => (
    <div data-permissions={JSON.stringify(permissions)}>
      <button disabled={isDisabled} onClick={onConfirm}>
        {children}
      </button>
      <div data-testid='revoke-modal-body'>{modalProps?.children}</div>
    </div>
  ),
}));

/* The link to the Enrollment tokens app resolves its URL through the
navigation service, which has no history to read outside the running app. */
jest.mock('../../../../../react-services/navigation-service', () => ({
  __esModule: true,
  default: {
    getInstance: () => ({
      getAppURL: (appId: string) => `/app/${appId}`,
    }),
  },
}));

const createToken = createEnrollmentToken as jest.Mock;
/* The settings are read at import time as well, before anything declared here
exists, so a test that needs other values swaps what the mock returns instead
of the mock reading variables of the test. */
const getUiSettingsMock = getUiSettings as jest.Mock;
const defaultUiSettings = getUiSettingsMock();
const withUiSettings = (
  values: Record<string, unknown>,
  overridden: string[] = [],
) =>
  getUiSettingsMock.mockReturnValue({
    get: (key: string, defaultValue?: unknown) =>
      key in values ? values[key] : defaultUiSettings.get(key, defaultValue),
    isOverridden: (key: string) => overridden.includes(key),
  });
const listTokens = getEnrollmentTokens as jest.Mock;
const lookupToken = getEnrollmentToken as jest.Mock;
const revokeToken = revokeEnrollmentToken as jest.Mock;

const MINTED = {
  token: 'abc',
  id: 'id-1',
  address: 'manager.example.com',
  expires: '2026-10-09T05:12:40+00:00',
};

const defaultFormFieldData: EnhancedFieldConfiguration = {
  changed: true,
  value: '',
  error: null,
  currentValue: '',
  initialValue: '',
  type: 'text',
  onChange: () => {},
  setInputRef: () => {},
  inputRef: null,
};

const field = (
  value = '',
  error: string | null = null,
): EnhancedFieldConfiguration => ({
  ...defaultFormFieldData,
  value,
  currentValue: value,
  error,
});

/* A field whose `onChange` can be asserted on, for the tests about what a tab
change does to the values left behind on the tab being closed. */
const watchedField = (value = '', error: string | null = null) => ({
  ...field(value, error),
  onChange: jest.fn(),
});

const buildFormFields = (
  overrides: Partial<UseFormReturn['fields']> = {},
): UseFormReturn['fields'] => ({
  serverAddress: field('manager.example.com'),
  serverPort: field(''),
  serverPath: field(''),
  existingEnrollmentToken: field(''),
  enrollmentTokenTtl: field(''),
  enrollmentTokenMaxUses: { ...field(''), type: 'number' },
  enrollmentTokenDescription: field(''),
  ...overrides,
});

/* Queried by role: the step description mentions "advanced options" too, so a
text query would match the paragraph as well as the button. */
const advancedOptionsToggle = () =>
  screen.getByRole('button', { name: /^Advanced options$/ });

const generateTab = () =>
  screen.getByRole('tab', { name: 'Generate a new token' });
const existingTab = () =>
  screen.getByRole('tab', { name: 'Use an existing token' });

/* The step hands its token up to the wizard, which hands it back as a prop and
decides from it what the deployment commands are built with. Holding that state
here rather than passing a bare mock is what makes a tab change observable: the
token committed on the tab being left has to come back as `null`. */
const Harness = ({
  formFields,
  initialToken,
  onTokenChange,
  canCreateEnrollmentToken,
}: {
  formFields: UseFormReturn['fields'];
  initialToken: EnrollmentToken | null;
  onTokenChange: (token: EnrollmentToken | null) => void;
  canCreateEnrollmentToken?: boolean;
}) => {
  const [token, setToken] = useState<EnrollmentToken | null>(initialToken);
  return (
    <EnrollmentTokenInput
      formFields={formFields}
      enrollmentToken={token}
      onEnrollmentTokenChange={next => {
        setToken(next);
        onTokenChange(next);
      }}
      canCreateEnrollmentToken={canCreateEnrollmentToken}
    />
  );
};

/* The mint inputs live in the advanced options flyout, so a test that is
about one of them has to open it first. `collapsed` keeps it shut for the tests
that are about the closed state itself. */
interface RenderOptions {
  formFields?: Partial<UseFormReturn['fields']>;
  enrollmentToken?: EnrollmentToken | null;
  collapsed?: boolean;
  canCreateEnrollmentToken?: boolean;
}

const renderInput = (props: RenderOptions = {}) => {
  const onEnrollmentTokenChange = jest.fn();
  const utils = render(
    <Harness
      formFields={buildFormFields(props.formFields)}
      initialToken={props.enrollmentToken ?? null}
      onTokenChange={onEnrollmentTokenChange}
      canCreateEnrollmentToken={props.canCreateEnrollmentToken}
    />,
  );
  if (
    !props.collapsed &&
    screen.queryByRole('button', { name: /^Advanced options$/ })
  ) {
    fireEvent.click(advancedOptionsToggle());
  }
  return { ...utils, onEnrollmentTokenChange };
};

const existingTokenInput = () =>
  screen.getByPlaceholderText('Paste a stored enrollment token');
const lifetimeInput = () => screen.getByPlaceholderText('1d');
const enrollmentsInput = () => screen.getByPlaceholderText('Unlimited');
const descriptionInput = () =>
  screen.getByPlaceholderText('What this token is for');
const generateButton = () => screen.getByRole('button', { name: /Generate/ });

/* The id generator is stubbed in this environment, so every control shares one
`aria-labelledby` target and an accessible-name query cannot tell them apart.
The switches are reached through their visible label instead. */
const switchFor = (label: string) =>
  screen
    .getByText(label)
    .closest('.euiSwitch')
    ?.querySelector('button[role="switch"]') as HTMLElement;

const embedCaSwitch = () => switchFor('Carry the CA certificate in the token');
const noCredentialSwitch = () =>
  switchFor('Mint the token without a credential');

beforeEach(() => {
  getUiSettingsMock.mockReturnValue(defaultUiSettings);
  createToken.mockReset();
  listTokens.mockReset();
  listTokens.mockResolvedValue({ tokens: [], total: 0 });
  lookupToken.mockReset();
  lookupToken.mockResolvedValue(undefined);
  revokeToken.mockReset();
});

/* Pasting a stored token needs no permission, so an operator who cannot mint
keeps the step with only that tab. */
describe('EnrollmentTokenInput without the permission to mint', () => {
  it('offers only the reuse tab', () => {
    renderInput({ canCreateEnrollmentToken: false });

    expect(existingTab()).toHaveAttribute('aria-selected', 'true');
    expect(
      screen.queryByRole('tab', { name: 'Generate a new token' }),
    ).not.toBeInTheDocument();
    expect(existingTokenInput()).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Generate/ }),
    ).not.toBeInTheDocument();
  });

  it('shows no warning about the permission', () => {
    renderInput({ canCreateEnrollmentToken: false });

    expect(document.querySelector('.euiCallOut')).toBeNull();
  });

  it('deploys with a pasted token', () => {
    const { onEnrollmentTokenChange } = renderInput({
      canCreateEnrollmentToken: false,
      formFields: { existingEnrollmentToken: field('eyJ2ZXIiOjEs') },
    });

    expect(onEnrollmentTokenChange).toHaveBeenCalledWith({
      source: 'existing',
      token: 'eyJ2ZXIiOjEs',
    });
  });

  it('offers both tabs when the permission is there', () => {
    renderInput();

    expect(generateTab()).toBeInTheDocument();
    expect(existingTab()).toBeInTheDocument();
  });
});

/* A token is either minted here or reused from an earlier deployment. Reading
one tab at a time is what keeps the step short, and it replaces the pair of
inputs that used to sit on screen together with whichever one was not in use
disabled. */
describe('EnrollmentTokenInput token source tabs', () => {
  it('opens on the generate tab, with the reuse field off screen', () => {
    renderInput();
    expect(generateTab()).toHaveAttribute('aria-selected', 'true');
    expect(lifetimeInput()).toBeInTheDocument();
    expect(
      screen.queryByPlaceholderText('Paste a stored enrollment token'),
    ).not.toBeInTheDocument();
  });

  it('shows only the reuse field on the other tab', () => {
    renderInput();
    fireEvent.click(existingTab());

    expect(existingTokenInput()).toBeInTheDocument();
    expect(screen.queryByPlaceholderText('1d')).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText('Unlimited')).not.toBeInTheDocument();
    expect(
      screen.queryByPlaceholderText('What this token is for'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('Carry the CA certificate in the token'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Generate/ }),
    ).not.toBeInTheDocument();
  });

  /* A token already in the field is in effect, so it must not sit behind a tab
  the operator has no reason to open. */
  it('opens on the reuse tab when a token is already in the field', () => {
    renderInput({
      formFields: { existingEnrollmentToken: field('eyJ2ZXIiOjEs') },
    });
    expect(existingTab()).toHaveAttribute('aria-selected', 'true');
    expect(existingTokenInput()).toBeInTheDocument();
  });

  /* An error that cannot be seen cannot be corrected. */
  it('opens on the reuse tab when that field is in error', () => {
    renderInput({
      formFields: {
        existingEnrollmentToken: field(
          "ey'JzZXIi",
          'The character "\'" is not valid in an enrollment token.',
        ),
      },
    });
    expect(existingTab()).toHaveAttribute('aria-selected', 'true');
  });

  it('keeps what was typed on the tab being left', () => {
    const existing = watchedField('eyJ2ZXIiOjEs');
    renderInput({ formFields: { existingEnrollmentToken: existing } });

    fireEvent.click(generateTab());
    expect(existing.onChange).not.toHaveBeenCalled();
  });

  /* The wizard withholds the deployment commands while any field is in error
  and names the field in a banner, so an error left on an input that is no
  longer rendered would block the wizard from somewhere nobody can reach. */
  it('clears a value that does not validate on the way out', () => {
    const existing = watchedField(
      "ey'JzZXIi",
      'The character "\'" is not valid in an enrollment token.',
    );
    renderInput({ formFields: { existingEnrollmentToken: existing } });

    fireEvent.click(generateTab());
    expect(existing.onChange).toHaveBeenCalledWith({ target: { value: '' } });
  });

  it('clears a mint field that does not validate on the way out', () => {
    const ttl = watchedField('banana', 'Use a number of seconds, or 30d.');
    const description = watchedField('Laptops');
    renderInput({
      formFields: {
        enrollmentTokenTtl: ttl,
        enrollmentTokenDescription: description,
      },
    });

    fireEvent.click(existingTab());
    expect(ttl.onChange).toHaveBeenCalledWith({ target: { value: '' } });
    /* Only the broken one: the rest of the tab is work worth coming back to. */
    expect(description.onChange).not.toHaveBeenCalled();
  });

  /* The open tab owns the token the deployment command is built from. */
  it('drops the token committed on the tab being left', () => {
    const { onEnrollmentTokenChange } = renderInput({
      enrollmentToken: { source: 'generated', ...MINTED },
    });
    onEnrollmentTokenChange.mockClear();

    fireEvent.click(existingTab());
    expect(onEnrollmentTokenChange).toHaveBeenCalledWith(null);
  });

  /* The Enrollment tokens page shows the same expiry, so both follow the
  dashboard's date format and time zone rather than the browser's. */
  it('shows the expiry in the dashboard date format and time zone', async () => {
    createToken.mockResolvedValue(MINTED);
    renderInput();

    fireEvent.click(generateButton());
    expect(
      await screen.findByText(
        'Token successfully generated, valid until Oct 9, 2026 @ 01:12:40.000.',
      ),
    ).toBeVisible();
  });

  /* The server returns the token text once, so coming back to the tab must not
  cost the operator a second mint. */
  it('puts the token it minted back when the tab comes back', async () => {
    createToken.mockResolvedValue(MINTED);
    const { onEnrollmentTokenChange } = renderInput();

    fireEvent.click(generateButton());
    await waitFor(() =>
      expect(screen.getByText(/Token successfully generated/)).toBeVisible(),
    );

    fireEvent.click(existingTab());
    expect(onEnrollmentTokenChange).toHaveBeenLastCalledWith(null);

    fireEvent.click(generateTab());
    expect(onEnrollmentTokenChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ source: 'generated', token: 'abc' }),
    );
    expect(screen.getByText(/Token successfully generated/)).toBeVisible();
  });

  /* Cancel in the server address flyout puts the endpoint back, and the token
  minted for it with it. */
  it('does not hand over a token minted for an endpoint edited meanwhile', async () => {
    let resolveMint: (token: typeof MINTED) => void = () => {};
    createToken.mockReturnValue(
      new Promise(resolve => {
        resolveMint = resolve;
      }),
    );
    const onTokenChange = jest.fn();
    const harness = (port: string) => (
      <Harness
        formFields={buildFormFields({ serverPort: field(port) })}
        initialToken={null}
        onTokenChange={onTokenChange}
      />
    );
    const { rerender } = render(harness(''));
    fireEvent.click(generateButton());
    rerender(harness('8443'));
    await act(() => Promise.resolve(resolveMint(MINTED)));
    expect(onTokenChange).not.toHaveBeenCalled();

    rerender(harness(''));
    expect(onTokenChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ source: 'generated', token: 'abc' }),
    );
  });

  it('sets the token aside while the endpoint differs from the one it was minted for', async () => {
    createToken.mockResolvedValue(MINTED);
    const onTokenChange = jest.fn();
    const harness = (port: string) => (
      <Harness
        formFields={buildFormFields({ serverPort: field(port) })}
        initialToken={null}
        onTokenChange={onTokenChange}
      />
    );
    const { rerender } = render(harness(''));
    fireEvent.click(generateButton());
    await waitFor(() =>
      expect(onTokenChange).toHaveBeenLastCalledWith(
        expect.objectContaining({ source: 'generated', inUse: [] }),
      ),
    );

    rerender(harness('8443'));
    expect(onTokenChange).toHaveBeenLastCalledWith(null);

    rerender(harness(''));
    expect(onTokenChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ source: 'generated', token: 'abc' }),
    );
  });
});

describe('EnrollmentTokenInput advanced options', () => {
  it('keeps the mint inputs folded away until the operator asks for them', () => {
    renderInput({ collapsed: true });
    expect(screen.queryByPlaceholderText('1d')).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText('Unlimited')).not.toBeInTheDocument();
    expect(
      screen.queryByPlaceholderText('What this token is for'),
    ).not.toBeInTheDocument();
    /* The step is still completable while folded: that is the point of it. */
    expect(generateButton()).toBeEnabled();
  });

  it('reveals them when the button is clicked', () => {
    renderInput({ collapsed: true });
    fireEvent.click(advancedOptionsToggle());
    expect(lifetimeInput()).toBeInTheDocument();
    expect(enrollmentsInput()).toBeInTheDocument();
    expect(descriptionInput()).toBeInTheDocument();
  });

  /* A value in effect reaches the token though its input is hidden, so the
  step lists it. */
  it('lists the values in use while the flyout is closed', () => {
    renderInput({
      collapsed: true,
      formFields: { enrollmentTokenTtl: field('12h') },
    });
    expect(screen.getByText('Customized')).toBeInTheDocument();
    expect(screen.getByText('Lifetime: 12h')).toBeInTheDocument();
  });

  /* The deployment commands stay blocked until the error is fixed. */
  it('flags the step when a field is in error', () => {
    renderInput({
      collapsed: true,
      formFields: {
        enrollmentTokenTtl: field('banana', 'Use a number of seconds, or 30d.'),
      },
    });
    expect(screen.getByText('Has errors')).toBeInTheDocument();
  });

  /* The token is minted with them only when it is generated again. */
  it('warns in the flyout that a generated token keeps its options', () => {
    renderInput({ enrollmentToken: { ...MINTED, source: 'generated' } });
    expect(
      screen.getByText(
        'A token was already generated. Changes here apply only to the next token you generate.',
      ),
    ).toBeInTheDocument();
  });

  /* It can be long, and it does not change what the token does. */
  it('leaves the description out of the values in use', async () => {
    createToken.mockResolvedValue(MINTED);
    const { onEnrollmentTokenChange } = renderInput({
      collapsed: true,
      formFields: { enrollmentTokenDescription: field('Laptops') },
    });
    expect(screen.getByText('Customized')).toBeInTheDocument();
    expect(screen.queryByText(/Laptops/)).not.toBeInTheDocument();

    fireEvent.click(generateButton());
    await waitFor(() =>
      expect(onEnrollmentTokenChange).toHaveBeenCalledWith(
        expect.objectContaining({ source: 'generated', inUse: [] }),
      ),
    );
  });

  it('puts the switches back on Cancel', () => {
    renderInput();
    fireEvent.click(embedCaSwitch());
    expect(embedCaSwitch()).not.toBeChecked();
    expect(screen.getByText('Without embedded CA')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(screen.queryByText('Without embedded CA')).not.toBeInTheDocument();
    fireEvent.click(advancedOptionsToggle());
    expect(embedCaSwitch()).toBeChecked();
  });

  /* The manager refuses the request anyway, so it is not sent. */
  it.each(['enrollmentTokenTtl', 'enrollmentTokenDescription'])(
    'blocks generating while %s is in error',
    fieldName => {
      renderInput({
        formFields: { [fieldName]: field('x', 'Invalid value.') },
      });
      expect(generateButton()).toBeDisabled();
    },
  );
});

describe('EnrollmentTokenInput token flags', () => {
  it('folds the switches away with the rest of the advanced options', () => {
    renderInput({ collapsed: true });
    expect(
      screen.queryByText('Carry the CA certificate in the token'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('Mint the token without a credential'),
    ).not.toBeInTheDocument();
  });

  it('offers the CA embedded and the credential kept', () => {
    renderInput();
    expect(embedCaSwitch()).toBeChecked();
    expect(noCredentialSwitch()).not.toBeChecked();
  });

  it('mints with the CA when neither switch was touched', async () => {
    createToken.mockResolvedValue(MINTED);
    renderInput();

    fireEvent.click(generateButton());

    await waitFor(() => expect(createToken).toHaveBeenCalled());
    expect(createToken).toHaveBeenCalledWith(
      expect.objectContaining({ embedCa: true, noCredential: false }),
    );
  });

  it.each([
    ['Carry the CA certificate in the token', 'embedCa', false],
    ['Mint the token without a credential', 'noCredential', true],
  ])(
    'sends a change of %s with the mint request',
    async (label, flag, value) => {
      createToken.mockResolvedValue(MINTED);
      renderInput();

      fireEvent.click(switchFor(label));
      expect(switchFor(label)).toHaveAttribute('aria-checked', String(value));
      fireEvent.click(generateButton());

      await waitFor(() => expect(createToken).toHaveBeenCalled());
      expect(createToken).toHaveBeenCalledWith(
        expect.objectContaining({ [flag]: value }),
      );
    },
  );
});

/* The settings decide where the Embed CA switch starts, and forcing the setting
in the configuration file is how every token is made to carry the CA. */
describe('EnrollmentTokenInput Embed CA setting', () => {
  /* A switch the settings start off is in effect, so the step lists it. */
  it('starts the switch off and lists it when the setting is off', () => {
    withUiSettings({ 'enrollment.embed_ca': false });
    renderInput({ collapsed: true });
    expect(screen.getByText('Without embedded CA')).toBeInTheDocument();
    expect(screen.queryByText('Customized')).not.toBeInTheDocument();

    fireEvent.click(advancedOptionsToggle());
    expect(embedCaSwitch()).not.toBeChecked();
    expect(embedCaSwitch()).not.toBeDisabled();
  });

  it('mints with the CA while the switch keeps the preset value', async () => {
    withUiSettings({ 'enrollment.embed_ca': true });
    createToken.mockResolvedValue(MINTED);
    renderInput();

    fireEvent.click(generateButton());

    await waitFor(() => expect(createToken).toHaveBeenCalled());
    expect(createToken).toHaveBeenCalledWith(
      expect.objectContaining({ embedCa: true }),
    );
  });

  it('lets a token leave the CA out while the setting is not forced', async () => {
    withUiSettings({ 'enrollment.embed_ca': true });
    createToken.mockResolvedValue(MINTED);
    renderInput();

    fireEvent.click(embedCaSwitch());
    fireEvent.click(generateButton());

    await waitFor(() => expect(createToken).toHaveBeenCalled());
    expect(createToken).toHaveBeenCalledWith(
      expect.objectContaining({ embedCa: false }),
    );
  });

  it.each([true, false])(
    'locks the switch to a forced %s and mints with it',
    async value => {
      withUiSettings({ 'enrollment.embed_ca': value }, ['enrollment.embed_ca']);
      createToken.mockResolvedValue(MINTED);
      renderInput();

      expect(embedCaSwitch()).toBeDisabled();
      expect(embedCaSwitch()).toHaveAttribute('aria-checked', String(value));
      fireEvent.click(generateButton());

      await waitFor(() => expect(createToken).toHaveBeenCalled());
      expect(createToken).toHaveBeenCalledWith(
        expect.objectContaining({ embedCa: value }),
      );
    },
  );

  it('explains why the switch is locked', async () => {
    withUiSettings({}, ['enrollment.embed_ca']);
    renderInput();

    fireEvent.mouseOver(
      screen.getByText('Carry the CA certificate in the token'),
    );

    expect(
      await screen.findByText(
        'This value is set in the dashboard configuration file and cannot be changed here.',
      ),
    ).toBeInTheDocument();
  });
});

describe('EnrollmentTokenInput', () => {
  /* Leaving the wizard would discard a token generated here, which is the one
  value it cannot show again, so the link opens the app in its own tab rather
  than navigating in place. */
  it('links to the Enrollment tokens app in a new tab', () => {
    renderInput();

    const link = screen.getByRole('link', {
      name: /Manage the minted tokens/,
    });

    expect(link).toHaveAttribute('href', '/app/enrollment-tokens');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', expect.stringContaining('noreferrer'));
  });

  /* The token authenticates the enrollment: it is handed over through the
  clipboard, never rendered where it can be read off the screen. */
  it('hands the generated token over through the clipboard without showing it', () => {
    const execCommand = jest.fn().mockReturnValue(true);
    (document as unknown as { execCommand: unknown }).execCommand = execCommand;
    renderInput({
      enrollmentToken: {
        source: 'generated',
        ...MINTED,
        token: 'eyJ2ZXIiOjEs',
      },
    });
    expect(screen.queryByText(/eyJ2ZXIiOjEs/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Copy token/ }));
    expect(execCommand).toHaveBeenCalledWith('copy');
  });

  it('takes a readable stored token as the token to deploy with', () => {
    const { onEnrollmentTokenChange } = renderInput({
      formFields: { existingEnrollmentToken: field('  eyJ2ZXIiOjEs  ') },
    });
    expect(onEnrollmentTokenChange).toHaveBeenCalledWith({
      source: 'existing',
      token: 'eyJ2ZXIiOjEs',
    });
  });

  /* A pasted token is checked against the token list rather than trusted:
  the step used to report a revoked token as in use without a warning. */
  it('warns about a revoked stored token while still deploying with it', async () => {
    const toBase64Url = (binary: string) =>
      btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const key = toBase64Url(
      String.fromCharCode(...Array.from({ length: 32 }, (_, i) => i)),
    );
    const stored = toBase64Url(
      JSON.stringify({ ver: 1, adr: 'manager.example.com', pin: key, key }),
    );
    lookupToken.mockResolvedValue({
      id: 'AAECAwQFBgcICQoLDA0ODw',
      revoked: true,
    });

    const { onEnrollmentTokenChange } = renderInput({
      formFields: { existingEnrollmentToken: field(stored) },
    });

    expect(
      await screen.findByText('This token is revoked'),
    ).toBeInTheDocument();
    expect(lookupToken).toHaveBeenCalledWith('AAECAwQFBgcICQoLDA0ODw');
    expect(onEnrollmentTokenChange).toHaveBeenCalledWith({
      source: 'existing',
      token: stored,
    });
  });

  it('does not deploy with a stored token the form rejected', () => {
    const { onEnrollmentTokenChange } = renderInput({
      formFields: {
        existingEnrollmentToken: field(
          "ey'JzZXIi",
          'The character "\'" is not valid in an enrollment token.',
        ),
      },
    });
    expect(onEnrollmentTokenChange).not.toHaveBeenCalled();
  });

  it('drops a stored token that was cleared', () => {
    const { onEnrollmentTokenChange } = renderInput({
      enrollmentToken: { source: 'existing', token: 'eyJ2ZXIiOjEs' },
    });
    expect(onEnrollmentTokenChange).toHaveBeenCalledWith(null);
  });

  it('sends the description with the mint request', async () => {
    createToken.mockResolvedValue(MINTED);
    const { onEnrollmentTokenChange } = renderInput({
      formFields: {
        enrollmentTokenTtl: field('12h'),
        enrollmentTokenDescription: field('Laptops, Q4 rollout'),
      },
    });

    fireEvent.click(generateButton() as HTMLElement);

    await waitFor(() => {
      expect(createToken).toHaveBeenCalledWith(
        expect.objectContaining({
          address: 'manager.example.com',
          ttl: '12h',
          description: 'Laptops, Q4 rollout',
        }),
      );
    });
    expect(onEnrollmentTokenChange).toHaveBeenCalledWith(
      expect.objectContaining({ source: 'generated', token: 'abc' }),
    );
  });
});

describe('EnrollmentTokenInput unused tokens', () => {
  const future = new Date(Date.now() + 86400000).toISOString();
  const activeUnused = (id: string) => ({ id, uses: 0, expires: future });

  /* The commands carry the port and the path prefix only inside the token. */
  it('mints the token for the whole endpoint', async () => {
    createToken.mockResolvedValue(MINTED);
    renderInput({
      formFields: {
        serverPort: field('8443'),
        serverPath: field('/custom/'),
      },
    });
    fireEvent.click(generateButton());

    await waitFor(() => expect(createToken).toHaveBeenCalled());
    expect(createToken).toHaveBeenCalledWith(
      expect.objectContaining({
        address: 'manager.example.com',
        port: '8443',
        prefix: '/custom/',
      }),
    );
  });

  it('mints with a 1 day lifetime when none was entered', async () => {
    createToken.mockResolvedValue(MINTED);
    renderInput();
    fireEvent.click(generateButton());
    await waitFor(() =>
      expect(createToken).toHaveBeenCalledWith(
        expect.objectContaining({ ttl: '1d' }),
      ),
    );
  });

  it('keeps the lifetime the operator entered', async () => {
    createToken.mockResolvedValue(MINTED);
    renderInput({ formFields: { enrollmentTokenTtl: field('12h') } });
    fireEvent.click(generateButton());
    await waitFor(() =>
      expect(createToken).toHaveBeenCalledWith(
        expect.objectContaining({ ttl: '12h' }),
      ),
    );
  });

  it('offers to revoke the other active tokens that enrolled nobody', async () => {
    createToken.mockResolvedValue(MINTED);
    listTokens.mockResolvedValue({
      tokens: [
        activeUnused('id-1'),
        activeUnused('id-old'),
        { id: 'id-used', uses: 2, expires: future },
        { id: 'id-revoked', uses: 0, revoked: true, expires: future },
      ],
      total: 4,
    });
    renderInput();
    fireEvent.click(generateButton());
    expect(
      await screen.findByText(/1 earlier token is still active and unused/),
    ).toBeInTheDocument();
    revokeToken.mockResolvedValue(['id-old']);
    fireEvent.click(
      screen.getByRole('button', { name: 'Revoke unused tokens' }),
    );
    await waitFor(() => expect(revokeToken).toHaveBeenCalledWith('id-old'));
    expect(revokeToken).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(
        screen.queryByText(/still active and unused/),
      ).not.toBeInTheDocument(),
    );
  });

  it('lists the tokens to revoke and gates the action on the delete permission', async () => {
    createToken.mockResolvedValue(MINTED);
    listTokens.mockResolvedValue({
      tokens: [{ ...activeUnused('id-old'), description: 'staged rollout' }],
      total: 1,
    });
    renderInput();
    fireEvent.click(generateButton());
    await screen.findByText(/1 earlier token is still active and unused/);
    const body = screen.getByTestId('revoke-modal-body');
    ['ID', 'Description', 'Created', 'Expires'].forEach(header =>
      expect(
        within(body).getByRole('columnheader', { name: header }),
      ).toBeInTheDocument(),
    );
    expect(within(body).getByRole('table')).toBeInTheDocument();
    expect(body).toHaveTextContent('id-old');
    expect(body).toHaveTextContent('staged rollout');
    expect(
      screen.getByRole('button', { name: 'Revoke unused tokens' })
        .parentElement,
    ).toHaveAttribute(
      'data-permissions',
      JSON.stringify([
        { action: 'enrollment_token:delete', resource: '*:*:*' },
      ]),
    );
  });

  it('says so when more tokens exist than were looked at', async () => {
    createToken.mockResolvedValue(MINTED);
    listTokens.mockResolvedValue({
      tokens: [activeUnused('id-old')],
      total: 250,
    });
    renderInput();
    fireEvent.click(generateButton());
    expect(
      await screen.findByText(/At least 1 earlier token is still active/),
    ).toBeInTheDocument();
  });

  it('confirms with a toast once every token was revoked', async () => {
    createToken.mockResolvedValue(MINTED);
    listTokens.mockResolvedValue({
      tokens: [activeUnused('id-old')],
      total: 1,
    });
    revokeToken.mockResolvedValue(['id-old']);
    mockAddSuccess.mockClear();
    renderInput();
    fireEvent.click(generateButton());
    await screen.findByText(/still active and unused/);
    fireEvent.click(
      screen.getByRole('button', { name: 'Revoke unused tokens' }),
    );
    await waitFor(() => expect(mockAddSuccess).toHaveBeenCalled());
  });

  it('keeps the tokens that could not be revoked and shows the error', async () => {
    createToken.mockResolvedValue(MINTED);
    listTokens.mockResolvedValue({
      tokens: [activeUnused('id-a'), activeUnused('id-b')],
      total: 2,
    });
    revokeToken.mockImplementation((id: string) =>
      id === 'id-a'
        ? Promise.resolve([id])
        : Promise.reject(new Error('forbidden')),
    );
    mockAddSuccess.mockClear();
    renderInput();
    fireEvent.click(generateButton());
    await screen.findByText(/2 earlier tokens are still active and unused/);
    fireEvent.click(
      screen.getByRole('button', { name: 'Revoke unused tokens' }),
    );
    expect(
      await screen.findByText(/1 earlier token is still active and unused/),
    ).toBeInTheDocument();
    expect(screen.getByText('forbidden')).toBeInTheDocument();
    expect(mockAddSuccess).not.toHaveBeenCalled();
  });

  it('hides the callout on the existing token tab', async () => {
    createToken.mockResolvedValue(MINTED);
    listTokens.mockResolvedValue({
      tokens: [activeUnused('id-old')],
      total: 1,
    });
    renderInput();
    fireEvent.click(generateButton());
    await screen.findByText(/still active and unused/);
    fireEvent.click(existingTab());
    expect(
      screen.queryByText(/still active and unused/),
    ).not.toBeInTheDocument();
  });

  it('does not let a new token be generated while revoking', async () => {
    createToken.mockResolvedValue(MINTED);
    listTokens.mockResolvedValue({
      tokens: [activeUnused('id-old')],
      total: 1,
    });
    revokeToken.mockReturnValue(new Promise(() => {}));
    renderInput();
    fireEvent.click(generateButton());
    await screen.findByText(/still active and unused/);
    fireEvent.click(
      screen.getByRole('button', { name: 'Revoke unused tokens' }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: /Generate a new token/ }),
      ).toBeDisabled(),
    );
  });

  it('shows nothing when there are no other unused tokens', async () => {
    createToken.mockResolvedValue(MINTED);
    listTokens.mockResolvedValue({ tokens: [activeUnused('id-1')], total: 1 });
    renderInput();
    fireEvent.click(generateButton());
    await screen.findByText('Enrollment token generated');
    expect(
      screen.queryByText(/still active and unused/),
    ).not.toBeInTheDocument();
  });

  it('keeps the minted token when the lookup fails', async () => {
    createToken.mockResolvedValue(MINTED);
    listTokens.mockRejectedValue(new Error('boom'));
    renderInput();
    fireEvent.click(generateButton());
    expect(
      await screen.findByText('Enrollment token generated'),
    ).toBeInTheDocument();
  });
});
