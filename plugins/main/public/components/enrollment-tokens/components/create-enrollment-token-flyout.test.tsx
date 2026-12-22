import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import { CreateEnrollmentTokenFlyout } from './create-enrollment-token-flyout';
import {
  createEnrollmentToken,
  getListenerCertificateNames,
} from '../../../services/enrollment-tokens';

type AppConfigState = { appConfig: { data: Record<string, string> } };

/* The plugin settings the flyout reads its defaults from. Reset before each
test so only the tests that set them see prefilled fields. */
let mockAppConfig: Record<string, string> = {};
let mockAddressError: (value: string) => string | undefined = () => undefined;

const mockSetSetting = jest.fn();
/* The UI settings read directly rather than through the app config. */
let mockUiSettings: Record<string, unknown> = {};
/* The settings forced through `uiSettings.overrides`. */
let mockOverridden: string[] = [];

jest.mock('react-redux', () => ({
  useSelector: (selector: (state: AppConfigState) => unknown) =>
    selector({ appConfig: { data: mockAppConfig } }),
  useDispatch: () => jest.fn(),
}));

jest.mock(
  '../../../react-services/error-management/error-handler/error-handler',
  () => ({ ErrorHandler: { handleError: jest.fn() } }),
);

jest.mock('../../../kibana-services', () => ({
  getUiSettings: () => ({
    get: (key: string, defaultValue?: unknown) =>
      mockUiSettings[key] ?? defaultValue,
    set: mockSetSetting,
    isOverridden: (key: string) => mockOverridden.includes(key),
  }),
  getWazuhCorePlugin: () => ({
    SettingsValidator: {
      serverEndpointAddress: (value: string) => mockAddressError(value),
      serverEndpointPort: () => undefined,
      serverEndpointPathPrefix: () => undefined,
    },
  }),
}));

jest.mock('../../../react-services/time-service', () => ({
  formatUIDate: (date: string) => date,
}));

jest.mock('../../../services/enrollment-tokens', () => ({
  ...jest.requireActual('../../../services/enrollment-tokens/constants'),
  createEnrollmentToken: jest.fn(),
  getListenerCertificateNames: jest.fn(),
  validateEnrollmentTokenDescription: () => undefined,
  validateEnrollmentTokenTtl: () => undefined,
  validateEnrollmentTokenMaxUses: () => undefined,
}));

const createToken = createEnrollmentToken as jest.Mock;
const getNames = getListenerCertificateNames as jest.Mock;

const renderFlyout = (onClose: jest.Mock = jest.fn()) => {
  render(<CreateEnrollmentTokenFlyout onClose={onClose} />);
  return onClose;
};

const closeFlyout = () =>
  fireEvent.click(
    document.querySelector(
      '[data-test-subj="euiFlyoutCloseButton"]',
    ) as HTMLElement,
  );

const cancel = () =>
  fireEvent.click(screen.getByText('Cancel').closest('button') as HTMLElement);

const addressInput = () =>
  document.querySelector(
    '[data-test-subj="enrollmentTokenAddress"] input',
  ) as HTMLElement;

const addressValue = () =>
  document.querySelector(
    '[data-test-subj="enrollmentTokenAddress"] .euiComboBoxPill',
  )?.textContent ?? '';

const typeAddress = (address: string) => {
  fireEvent.change(addressInput(), { target: { value: address } });
  fireEvent.keyDown(addressInput(), { key: 'Enter' });
};

const fillAddress = () => typeAddress('manager.example.com');

const confirmationIsOpen = () =>
  screen.queryByText('Unsubmitted changes') !== null;

/* The id generator is stubbed in this environment, so every control ends up
with the same `aria-labelledby` target and an accessible-name query cannot tell
them apart. The switches are reached through their visible label instead. */
const switchFor = (label: string) =>
  screen
    .getByText(label)
    .closest('.euiSwitch')
    ?.querySelector('button[role="switch"]') as HTMLElement;

const embedCaSwitch = () => switchFor('Carry the CA certificate in the token');
const noCredentialSwitch = () =>
  switchFor('Mint the token without a credential');

const mint = async () => {
  fillAddress();
  fireEvent.click(screen.getByText('Create').closest('button') as HTMLElement);
  await waitFor(() => expect(createToken).toHaveBeenCalled());
  return createToken.mock.calls[0][0];
};

beforeEach(() => {
  mockSetSetting.mockReset();
  mockSetSetting.mockResolvedValue(true);
  mockAppConfig = {};
  mockUiSettings = {};
  mockOverridden = [];
  mockAddressError = () => undefined;
  createToken.mockReset();
  getNames.mockReset();
  getNames.mockResolvedValue([]);
  createToken.mockResolvedValue({
    token: 'abc',
    id: 'id-1',
    address: 'manager.example.com',
    expires: '2026-10-09T05:12:40+00:00',
  });
});

describe('CreateEnrollmentTokenFlyout', () => {
  it('offers the CA embedded and the credential kept', () => {
    renderFlyout();
    expect(embedCaSwitch()).toBeChecked();
    expect(noCredentialSwitch()).not.toBeChecked();
  });

  it('mints with the CA when neither switch was touched', async () => {
    renderFlyout();
    const request = await mint();
    expect(request).toEqual(
      expect.objectContaining({ embedCa: true, noCredential: false }),
    );
  });

  /* Without it, the agent fetches the CA from the manager and checks it against
  the pin. */
  it('leaves the CA out once the switch is off', async () => {
    renderFlyout();
    fireEvent.click(embedCaSwitch());
    expect(embedCaSwitch()).not.toBeChecked();

    const request = await mint();
    expect(request).toEqual(expect.objectContaining({ embedCa: false }));
  });

  /* The minted token is read the way the details flyout reads one, so both
  screens present the same fields the same way. */
  it('stacks the minted values under their labels', async () => {
    renderFlyout();
    await mint();

    const list = document.querySelector('.euiDescriptionList');
    expect(list).toHaveClass('euiDescriptionList--row');
    expect(list).not.toHaveClass('euiDescriptionList--column');
  });

  /* The two flags are independent: embedding the CA says nothing about whether
  the token carries a credential. */
  it('keeps the two flags independent', async () => {
    renderFlyout();
    fireEvent.click(embedCaSwitch());
    expect(noCredentialSwitch()).not.toBeChecked();

    const request = await mint();
    expect(request).toEqual(
      expect.objectContaining({ embedCa: false, noCredential: false }),
    );
  });

  /* The settings decide where the switch starts, and forcing the setting in the
  configuration file is how every token is made to carry the CA. */
  describe('Embed CA setting', () => {
    it('starts the switch on when the setting is on, and mints with it', async () => {
      mockUiSettings = { 'enrollment.embed_ca': true };
      renderFlyout();
      expect(embedCaSwitch()).toBeChecked();
      expect(embedCaSwitch()).not.toBeDisabled();

      const request = await mint();
      expect(request).toEqual(expect.objectContaining({ embedCa: true }));
    });

    it('lets a token leave the CA out while the setting is not forced', async () => {
      mockUiSettings = { 'enrollment.embed_ca': true };
      renderFlyout();
      fireEvent.click(embedCaSwitch());

      const request = await mint();
      expect(request).toEqual(expect.objectContaining({ embedCa: false }));
    });

    it.each([true, false])(
      'locks the switch to a forced %s and mints with it',
      async value => {
        mockUiSettings = { 'enrollment.embed_ca': value };
        mockOverridden = ['enrollment.embed_ca'];
        renderFlyout();
        expect(embedCaSwitch()).toBeDisabled();
        expect(embedCaSwitch()).toHaveAttribute('aria-checked', String(value));

        const request = await mint();
        expect(request).toEqual(expect.objectContaining({ embedCa: value }));
      },
    );

    it('explains why the switch is locked', async () => {
      mockOverridden = ['enrollment.embed_ca'];
      renderFlyout();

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

  describe('endpoint defaults', () => {
    const portInput = () => screen.getByPlaceholderText('1517');
    const prefixInput = () => screen.getByPlaceholderText('/wazuh-manager/');

    const create = async () => {
      fireEvent.click(
        screen.getByText('Create').closest('button') as HTMLElement,
      );
      await waitFor(() => expect(createToken).toHaveBeenCalled());
      return createToken.mock.calls[0][0];
    };

    /* The deploy wizard reads the same three settings, so a token minted here
    has to point the agent at the same endpoint as one minted there. */
    it('offers the address, port and prefix from the enrollment settings', async () => {
      mockAppConfig = {
        'enrollment.dns': 'manager.example.com',
        'enrollment.port': '443',
        'enrollment.path': '/wazuh-manager/',
      };
      renderFlyout();

      expect(addressValue()).toBe('manager.example.com');
      expect(portInput()).toHaveValue('443');
      expect(prefixInput()).toHaveValue('/wazuh-manager/');

      const request = await create();
      expect(request).toEqual(
        expect.objectContaining({
          address: 'manager.example.com',
          port: '443',
          prefix: '/wazuh-manager/',
        }),
      );
    });

    it('leaves the port and prefix empty while the settings are unset', async () => {
      renderFlyout();

      expect(portInput()).toHaveValue('');
      expect(prefixInput()).toHaveValue('');

      const request = await mint();
      expect(request).toEqual(
        expect.objectContaining({ port: '', prefix: '' }),
      );
    });

    /* Values the form was offered with are not the user's work, so they must
    not count as unsaved changes. */
    it('closes without asking when only the defaults are filled', () => {
      mockAppConfig = {
        'enrollment.dns': 'manager.example.com',
        'enrollment.port': '443',
        'enrollment.path': '/wazuh-manager/',
      };
      const onClose = renderFlyout();

      closeFlyout();
      expect(confirmationIsOpen()).toBe(false);
      expect(onClose).toHaveBeenCalledWith(false);
    });
  });

  describe('address outside the certificate', () => {
    const warning = () =>
      document.querySelector(
        '[data-test-subj="addressOutsideCertificateWarning"]',
      );
    const createButton = () =>
      screen.getByText('Create').closest('button') as HTMLElement;

    /* After a migration the setting often carries a name the certificate
    lacks: the form offers one it has rather than a warning. */
    it('replaces a prefilled address outside the certificate', async () => {
      mockAppConfig = { 'enrollment.dns': 'wazuh.acme.example' };
      getNames.mockResolvedValue(['manager.example.com', '10.0.0.5']);
      const onClose = renderFlyout();

      await waitFor(() => expect(addressValue()).toBe('manager.example.com'));
      expect(warning()).toBeNull();
      expect(createButton()).not.toBeDisabled();

      closeFlyout();
      expect(confirmationIsOpen()).toBe(false);
      expect(onClose).toHaveBeenCalledWith(false);
    });

    it('keeps a prefilled address in the certificate', async () => {
      mockAppConfig = { 'enrollment.dns': 'wazuh.acme.example' };
      getNames.mockResolvedValue(['Wazuh.Acme.example', '10.0.0.5']);
      renderFlyout();

      await waitFor(() => expect(getNames).toHaveBeenCalled());
      await screen.findByText('Create');
      expect(addressValue()).toBe('wazuh.acme.example');
      expect(warning()).toBeNull();
    });

    it('keeps a prefilled address a wildcard name covers', async () => {
      mockAppConfig = { 'enrollment.dns': 'wazuh.acme.example' };
      getNames.mockResolvedValue(['*.acme.example']);
      renderFlyout();

      await waitFor(() => expect(getNames).toHaveBeenCalled());
      await screen.findByText('Create');
      expect(addressValue()).toBe('wazuh.acme.example');
    });

    it('keeps the prefill when there are no names to compare with', async () => {
      mockAppConfig = { 'enrollment.dns': 'wazuh.acme.example' };
      getNames.mockRejectedValue(new Error('unavailable'));
      renderFlyout();

      await waitFor(() => expect(getNames).toHaveBeenCalled());
      await screen.findByText('Create');
      expect(addressValue()).toBe('wazuh.acme.example');
      expect(warning()).toBeNull();
    });

    it('warns once a typed address outside the certificate is entered', async () => {
      getNames.mockResolvedValue(['manager.example.com']);
      renderFlyout();
      await waitFor(() => expect(getNames).toHaveBeenCalled());

      fireEvent.change(addressInput(), {
        target: { value: 'other.example.com' },
      });
      expect(warning()).toBeNull();

      fireEvent.keyDown(addressInput(), { key: 'Enter' });

      await waitFor(() => expect(warning()).not.toBeNull());
      expect(warning()?.textContent).toContain(
        'The manager will refuse this address',
      );
      expect(warning()?.textContent).toContain('other.example.com');
      expect(
        document.querySelector(
          '[data-test-subj="addressOutsideCertificateDocsLink"]',
        ),
      ).toHaveAttribute(
        'href',
        expect.stringContaining(
          'user-manual/agent/agent-enrollment/troubleshooting.html#enrollment-token-refused-address-not-in-certificate-san',
        ),
      );
    });

    it('clears the warning once a certificate name is picked', async () => {
      getNames.mockResolvedValue(['10.0.0.5']);
      renderFlyout();
      await waitFor(() => expect(getNames).toHaveBeenCalled());
      typeAddress('other.example.com');
      await waitFor(() => expect(warning()).not.toBeNull());

      fireEvent.focus(addressInput());
      fireEvent.click(await screen.findByText('10.0.0.5'));

      await waitFor(() => expect(warning()).toBeNull());
    });

    it('keeps Create enabled, the manager decides', async () => {
      getNames.mockResolvedValue(['10.0.0.5']);
      renderFlyout();
      await waitFor(() => expect(getNames).toHaveBeenCalled());
      typeAddress('other.example.com');
      await waitFor(() => expect(warning()).not.toBeNull());

      expect(createButton()).not.toBeDisabled();
    });
  });

  describe('remember the endpoint', () => {
    const rememberSwitch = () =>
      document.querySelector(
        '[data-test-subj="rememberServerEndpoint"]',
      ) as HTMLElement;

    it('saves the address, port and prefix as the settings', async () => {
      mockAppConfig = {
        'enrollment.dns': 'old.example.com',
        'enrollment.port': '1517',
        'enrollment.path': '',
      };
      getNames.mockResolvedValue(['manager.example.com']);
      renderFlyout();
      await waitFor(() => expect(getNames).toHaveBeenCalled());

      typeAddress('manager.example.com');
      fireEvent.click(rememberSwitch());

      await waitFor(() => expect(mockSetSetting).toHaveBeenCalledTimes(3));
      expect(mockSetSetting).toHaveBeenCalledWith(
        'enrollment.dns',
        'manager.example.com',
      );
      expect(mockSetSetting).toHaveBeenCalledWith('enrollment.port', '1517');
      expect(mockSetSetting).toHaveBeenCalledWith('enrollment.path', '');
    });

    it('is on for the endpoint the settings already hold', () => {
      mockAppConfig = { 'enrollment.dns': 'manager.example.com' };
      renderFlyout();

      expect(rememberSwitch()).toHaveAttribute('aria-checked', 'true');
    });

    it('cannot be turned on without an address', () => {
      renderFlyout();

      expect(rememberSwitch()).toBeDisabled();
    });
  });

  describe('settings forced in the configuration file', () => {
    const portInput = () => screen.getByPlaceholderText('1517');
    const prefixInput = () => screen.getByPlaceholderText('/wazuh-manager/');
    const rememberSwitch = () =>
      document.querySelector(
        '[data-test-subj="rememberServerEndpoint"]',
      ) as HTMLElement;

    it('locks the forced inputs to their values and leaves the others editable', async () => {
      mockAppConfig = {
        'enrollment.dns': 'manager.example.com',
        'enrollment.port': '443',
        'enrollment.path': '',
      };
      mockOverridden = ['enrollment.dns', 'enrollment.port'];
      renderFlyout();

      expect(addressValue()).toBe('manager.example.com');
      expect(addressInput()).toBeDisabled();
      expect(portInput()).toHaveValue('443');
      expect(portInput()).toBeDisabled();
      expect(prefixInput()).not.toBeDisabled();
      expect(rememberSwitch()).toHaveAttribute('aria-checked', 'true');
      expect(rememberSwitch()).toBeDisabled();

      fireEvent.click(
        screen.getByText('Create').closest('button') as HTMLElement,
      );
      await waitFor(() => expect(createToken).toHaveBeenCalled());
      expect(createToken.mock.calls[0][0]).toEqual(
        expect.objectContaining({
          address: 'manager.example.com',
          port: '443',
        }),
      );
    });

    /* YAML reads an unquoted port as a number, which the text input has to
    show and the mint request has to carry as the text it validates. */
    it('takes a port forced as a number', async () => {
      mockAppConfig = {
        'enrollment.dns': 'manager.example.com',
        'enrollment.port': 443 as unknown as string,
      };
      mockOverridden = ['enrollment.port'];
      renderFlyout();

      expect(portInput()).toHaveValue('443');
      fireEvent.click(
        screen.getByText('Create').closest('button') as HTMLElement,
      );
      await waitFor(() => expect(createToken).toHaveBeenCalled());
      expect(createToken.mock.calls[0][0]).toEqual(
        expect.objectContaining({ port: '443' }),
      );
    });

    it('explains why a forced input is locked', async () => {
      mockAppConfig = { 'enrollment.port': '443' };
      mockOverridden = ['enrollment.port'];
      renderFlyout();

      fireEvent.mouseOver(portInput());

      expect(
        await screen.findByText(
          'This value is set in the dashboard configuration file and cannot be changed here.',
        ),
      ).toBeInTheDocument();
    });

    it('keeps a forced address outside the certificate', async () => {
      mockAppConfig = { 'enrollment.dns': 'wazuh.acme.example' };
      mockOverridden = ['enrollment.dns'];
      getNames.mockResolvedValue(['manager.example.com']);
      renderFlyout();

      await waitFor(() => expect(getNames).toHaveBeenCalled());
      await screen.findByText('Create');
      expect(addressValue()).toBe('wazuh.acme.example');
    });
  });

  describe('address suggestions', () => {
    const createButton = () =>
      screen.getByText('Create').closest('button') as HTMLElement;

    it('suggests the names in the listener certificates', async () => {
      getNames.mockResolvedValue(['manager.example.com', '10.0.0.5']);
      renderFlyout();

      fireEvent.focus(addressInput());

      expect(await screen.findByText('10.0.0.5')).toBeInTheDocument();
      expect(screen.getAllByText('manager.example.com').length).toBeGreaterThan(
        0,
      );
    });

    it('selects one that is not local, without counting it as a change', async () => {
      getNames.mockResolvedValue(['127.0.0.1', 'manager.example.com']);
      const onClose = renderFlyout();
      await waitFor(() => expect(addressValue()).toBe('manager.example.com'));

      closeFlyout();
      expect(confirmationIsOpen()).toBe(false);
      expect(onClose).toHaveBeenCalledWith(false);
    });

    it('mints with the suggestion the user picks', async () => {
      getNames.mockResolvedValue(['manager.example.com', '10.0.0.5']);
      renderFlyout();

      fireEvent.focus(addressInput());
      fireEvent.click(await screen.findByText('10.0.0.5'));
      fireEvent.click(createButton());

      await waitFor(() => expect(createToken).toHaveBeenCalled());
      expect(createToken.mock.calls[0][0]).toEqual(
        expect.objectContaining({ address: '10.0.0.5' }),
      );
    });

    it('accepts a typed address that is not suggested', async () => {
      getNames.mockResolvedValue(['manager.example.com']);
      renderFlyout();
      await waitFor(() => expect(getNames).toHaveBeenCalled());

      typeAddress('other.example.com');
      expect(addressValue()).toBe('other.example.com');

      fireEvent.click(createButton());
      await waitFor(() => expect(createToken).toHaveBeenCalled());
      expect(createToken.mock.calls[0][0]).toEqual(
        expect.objectContaining({ address: 'other.example.com' }),
      );
    });

    it('takes a typed address when the names cannot be loaded', async () => {
      getNames.mockRejectedValue(new Error('403 Forbidden'));
      renderFlyout();
      await waitFor(() => expect(getNames).toHaveBeenCalled());

      const request = await mint();
      expect(request).toEqual(
        expect.objectContaining({ address: 'manager.example.com' }),
      );
      expect(screen.queryByText('403 Forbidden')).not.toBeInTheDocument();
    });

    it('shows a loading state while the names are fetched', () => {
      getNames.mockReturnValue(new Promise(() => {}));
      renderFlyout();

      expect(
        document.querySelector(
          '[data-test-subj="enrollmentTokenAddress"] .euiLoadingSpinner',
        ),
      ).not.toBeNull();
    });

    it('validates the address and blocks the mint while it is invalid', async () => {
      mockAddressError = value =>
        value.includes(' ') ? 'It should be a valid address.' : undefined;
      renderFlyout();
      await waitFor(() => expect(getNames).toHaveBeenCalled());

      typeAddress('bad address');

      expect(
        screen.getByText('It should be a valid address.'),
      ).toBeInTheDocument();
      expect(createButton()).toBeDisabled();
    });
  });

  /* A half-filled form is work that closing the flyout would throw away, and
  the flyout closes on a stray click as readily as on a deliberate one. */
  describe('unsaved changes', () => {
    it('closes without asking while the form is untouched', () => {
      const onClose = renderFlyout();

      closeFlyout();
      expect(confirmationIsOpen()).toBe(false);
      expect(onClose).toHaveBeenCalledWith(false);
    });

    it('asks before discarding a partially filled form', () => {
      const onClose = renderFlyout();
      fillAddress();

      closeFlyout();
      expect(confirmationIsOpen()).toBe(true);
      expect(onClose).not.toHaveBeenCalled();
    });

    /* The switches are held outside the validated form state, so their dirty
    check is a separate one that could be forgotten. */
    it('asks after only a switch was turned on', () => {
      const onClose = renderFlyout();
      fireEvent.click(embedCaSwitch());

      closeFlyout();
      expect(confirmationIsOpen()).toBe(true);
      expect(onClose).not.toHaveBeenCalled();
    });

    /* A switch the settings start on is the value it was offered with, the
    same as a prefilled field. */
    it('closes without asking while the switch keeps its preset value', () => {
      mockUiSettings = { 'enrollment.embed_ca': true };
      const onClose = renderFlyout();

      closeFlyout();
      expect(confirmationIsOpen()).toBe(false);
      expect(onClose).toHaveBeenCalledWith(false);
    });

    it('asks after a preset switch was turned off', () => {
      mockUiSettings = { 'enrollment.embed_ca': true };
      const onClose = renderFlyout();
      fireEvent.click(embedCaSwitch());

      closeFlyout();
      expect(confirmationIsOpen()).toBe(true);
      expect(onClose).not.toHaveBeenCalled();
    });

    it('keeps the form when the confirmation is declined', () => {
      const onClose = renderFlyout();
      fillAddress();
      closeFlyout();

      fireEvent.click(screen.getByText("No, don't do it"));
      expect(confirmationIsOpen()).toBe(false);
      expect(onClose).not.toHaveBeenCalled();
      expect(addressValue()).toBe('manager.example.com');
    });

    it('discards the form once the confirmation is accepted', () => {
      const onClose = renderFlyout();
      fillAddress();
      closeFlyout();

      fireEvent.click(screen.getByText('Yes, do it'));
      expect(confirmationIsOpen()).toBe(false);
      expect(onClose).toHaveBeenCalledWith(false);
    });

    /* The footer button is the deliberate way out, and it leads to the same
    loss as the header X. */
    it('guards the footer Cancel button too', () => {
      const onClose = renderFlyout();
      fillAddress();

      cancel();
      expect(confirmationIsOpen()).toBe(true);
      expect(onClose).not.toHaveBeenCalled();
    });

    /* Once the token is minted the form is gone and the only thing left to do
    is close: prompting there would guard nothing and stand in the way. */
    it('stops asking once the token was minted', async () => {
      const onClose = renderFlyout();
      await mint();

      fireEvent.click(
        screen.getByText('Close').closest('button') as HTMLElement,
      );
      expect(confirmationIsOpen()).toBe(false);
      expect(onClose).toHaveBeenCalledWith(true);
    });
  });
});
