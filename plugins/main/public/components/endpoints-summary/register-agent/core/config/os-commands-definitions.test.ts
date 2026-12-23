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

/* The 5.0 installer ignores the 4.x registration variables: the token alone
names the manager and carries the credential. */
it('defines neither the endpoint nor the password variable', () => {
  const properties = Object.values(optionalParamsDefinitions).map(
    ({ property }) => property,
  );
  expect(properties).not.toContain('WAZUH_MANAGER_ENDPOINT');
  expect(properties).not.toContain('WAZUH_REGISTRATION_PASSWORD');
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
        // yum installs the package only when its signature verifies with that key.
        expect(command).toMatch(
          /&& sudo yum install -y --disablerepo='\*' --setopt=localpkg_gpgcheck=1 \.\/package$/,
        );
      }
      const aptSource = preRelease
        ? `https://packages-staging.xdrsiem.wazuh.info/pre-release/${PLUGIN_MAJOR_VERSION}.x/apt unstable`
        : `https://packages.wazuh.com/production/${PLUGIN_MAJOR_VERSION}.x/apt stable`;
      for (const command of [debAmd, debArm]) {
        expect(
          command.startsWith(
            `sudo wget -qO /usr/share/keyrings/wazuh.asc ${keyUrl} && sudo chmod 644 /usr/share/keyrings/wazuh.asc && `,
          ),
        ).toBe(true);
        expect(command).toContain(
          `echo "deb [signed-by=/usr/share/keyrings/wazuh.asc] ${aptSource} main" | sudo tee /etc/apt/sources.list.d/wazuh.list`,
        );
        // apt installs the version of the server, then the repository is disabled.
        expect(command).toMatch(
          /&& sudo apt-get install --reinstall -y wazuh-agent=5\.0\.0-1 && sudo sed -i "s\/\^deb \/#deb \/" \/etc\/apt\/sources\.list\.d\/wazuh\.list && sudo apt-get update$/,
        );
        expect(command).not.toContain('https://example.com/package');
      }
    },
  );
});

describe('local package signing key', () => {
  afterEach(() => {
    mockPreRelease = false;
  });

  it.each([
    [false, 'https://packages.wazuh.com/key/GPG-KEY-WAZUH'],
    [true, 'https://packages-staging.xdrsiem.wazuh.info/key/GPG-KEY-WAZUH'],
  ])(
    'RPM options link the key of the build (pre-release: %p)',
    (preRelease, keyUrl) => {
      mockPreRelease = preRelease;
      const keyUrls = Object.fromEntries(
        osCommandsDefinitions.flatMap(({ options }) =>
          options.map(option => [
            option.architecture,
            option.localPackageKeyUrl?.(),
          ]),
        ),
      );
      expect(keyUrls['RPM amd64']).toBe(keyUrl);
      expect(keyUrls['RPM aarch64']).toBe(keyUrl);
      expect(keyUrls['DEB amd64']).toBeUndefined();
      expect(keyUrls['MSI 32/64 bits']).toBeUndefined();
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
