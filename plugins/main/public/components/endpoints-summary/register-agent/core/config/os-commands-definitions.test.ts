import {
  optionalParamsDefinitions,
  osCommandsDefinitions,
  tOptionalParameters,
} from './os-commands-definitions';
import { IOptionalParameters } from '../register-commands/types';
import { PLUGIN_MAJOR_VERSION } from '../../../../../../common/constants';

let mockPreRelease = false;
jest.mock('../../../../../kibana-services', () => ({
  getWazuhStage: () => '',
  isWazuhPreRelease: () => mockPreRelease,
}));

const linux = { name: 'LINUX', architecture: 'DEB amd64' };
const windows = { name: 'WINDOWS', architecture: 'MSI 32/64 bits' };
const macos = { name: 'macOS', architecture: 'Intel' };

describe('optionalParamsDefinitions - sslVerification', () => {
  /* The agent verifies by default, so the enabled state has nothing to add to
  the command. Only the deliberate opt-out is spelled out. */
  it.each([linux, windows, macos])(
    'renders nothing when verification is enabled (%p)',
    selectedOS => {
      const result = optionalParamsDefinitions.sslVerification.getParamCommand(
        {
          name: 'sslVerification',
          property: 'WAZUH_SSL_VERIFICATION',
          value: true,
        },
        selectedOS,
      );
      expect(result).toBe('');
    },
  );

  it.each([linux, windows, macos])(
    'renders the opt-out when verification is disabled (%p)',
    selectedOS => {
      const result = optionalParamsDefinitions.sslVerification.getParamCommand(
        {
          name: 'sslVerification',
          property: 'WAZUH_SSL_VERIFICATION',
          value: false,
        },
        selectedOS,
      );
      expect(result).toBe("WAZUH_SSL_VERIFICATION='none'");
    },
  );
});

/* The 5.0 installer refuses WAZUH_REGISTRATION_CA as a removed variable. */
it('defines no CA variable for any operating system', () => {
  const properties = Object.values(optionalParamsDefinitions).map(
    ({ property }) => property,
  );
  expect(properties).not.toContain('WAZUH_REGISTRATION_CA');
});

describe('Linux install commands - GPG key', () => {
  const linuxOptions = osCommandsDefinitions.find(
    ({ name }) => name === 'LINUX',
  )!.options;
  const getCommands = () =>
    linuxOptions.map(option =>
      option.installCommand({
        name: 'LINUX',
        architecture: option.architecture,
        wazuhVersion: '5.0.0',
        urlPackage: 'https://example.com/package',
        packageName: 'package',
        optionals: {} as IOptionalParameters<tOptionalParameters>,
      }),
    );

  afterEach(() => {
    mockPreRelease = false;
  });

  it.each([
    [false, 'https://packages.wazuh.com/key/GPG-KEY-WAZUH'],
    [true, 'https://packages-staging.xdrsiem.wazuh.info/key/GPG-KEY-WAZUH'],
  ])(
    'imports the key of the build first (pre-release: %p)',
    (preRelease, keyUrl) => {
      mockPreRelease = preRelease;
      const [debAmd, rpmAmd, debArm, rpmArm] = getCommands();
      for (const command of [rpmAmd, rpmArm]) {
        expect(command.startsWith(`sudo rpm --import ${keyUrl} && curl`)).toBe(
          true,
        );
        // rpm -ihv runs only after the signature is present and verified.
        expect(
          command.endsWith(
            ` && rpm -K --define '_pkgverify_level signature' package && { [ "$(rpm --eval '%_pkgverify_level')" != '%_pkgverify_level' ] || LC_ALL=C rpm -Kv package | grep -q 'Signature, key ID [0-9a-f]*: OK'; } && sudo rpm -ihv package`,
          ),
        ).toBe(true);
      }
      const aptSource = preRelease
        ? `https://packages-staging.xdrsiem.wazuh.info/pre-release/${PLUGIN_MAJOR_VERSION}.x/apt unstable`
        : `https://packages.wazuh.com/production/${PLUGIN_MAJOR_VERSION}.x/apt stable`;
      for (const command of [debAmd, debArm]) {
        expect(
          command.startsWith(
            `sudo wget -qO /usr/share/keyrings/wazuh.asc ${keyUrl} && sudo chmod 644 /usr/share/keyrings/wazuh.asc && wget https://example.com/package && `,
          ),
        ).toBe(true);
        expect(command).toContain(
          `echo "deb [signed-by=/usr/share/keyrings/wazuh.asc] ${aptSource} main"`,
        );
        // dpkg runs only after the package matches the SHA-256 of the verified index.
        expect(command).toMatch(
          /&& sudo apt-get update -qq -c \$d\/apt\.conf && .* \| sha256sum -c --quiet && sudo rm -rf \$d && sudo dpkg -i \.\/package$/,
        );
      }
    },
  );

  // rpm before 4.14.2 ignores _pkgverify_level; there the grep must find a verified signature.
  it.each([
    [
      'verified',
      true,
      '    Header V3 RSA/SHA256 Signature, key ID 29111145: OK',
    ],
    [
      'unknown key',
      false,
      '    Header V4 RSA/SHA512 Signature, key ID 3449b19f: NOKEY',
    ],
    [
      'unsigned',
      false,
      '    Header SHA1 digest: OK (dd76c32050f3da3d8d1ccad65de4fee71be603a4)',
    ],
  ])(
    'RPM fallback check on rpm 4.11, %s (installs: %p)',
    (_, installs, line) => {
      const [, rpmAmd, , rpmArm] = getCommands();
      for (const command of [rpmAmd, rpmArm]) {
        const pattern = command.match(/\| grep -q '([^']+)'/)![1];
        expect(new RegExp(pattern).test(line)).toBe(installs);
      }
    },
  );
});

describe('local package install commands', () => {
  it.each(
    osCommandsDefinitions.flatMap(({ name, options }) =>
      options.map(option => [name, option.architecture, option] as const),
    ),
  )('%s %s installs the package from the current folder', (name, _, option) => {
    const packageName = option.packageName({
      name,
      architecture: option.architecture,
      wazuhVersion: '5.0.0',
    } as never);
    const command = option.localInstallCommand!({
      name,
      architecture: option.architecture,
      wazuhVersion: '5.0.0',
      packageName,
      optionals: {
        enrollmentToken: "WAZUH_ENROLLMENT_TOKEN='token'",
      } as IOptionalParameters<tOptionalParameters>,
    } as never);

    const localPaths = [`./${packageName}`, `.\\${packageName}`];
    expect(localPaths.some(path => command.includes(path))).toBe(true);
    expect(command).toContain("WAZUH_ENROLLMENT_TOKEN='token'");
    expect(command).not.toMatch(/https?:\/\//);
  });
});
