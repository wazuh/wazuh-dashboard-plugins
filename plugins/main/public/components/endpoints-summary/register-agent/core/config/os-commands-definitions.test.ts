import {
  optionalParamsDefinitions,
  osCommandsDefinitions,
  tOptionalParameters,
} from './os-commands-definitions';
import { IOptionalParameters } from '../register-commands/types';
import { PLUGIN_MAJOR_VERSION } from '../../../../../../common/constants';
import { execSync } from 'child_process';
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

let mockPreRelease = false;
let mockStage = '';
jest.mock('../../../../../kibana-services', () => ({
  getWazuhStage: () => mockStage,
  isWazuhPreRelease: () => mockPreRelease,
  hasStageInPackageName: () => mockPreRelease || /^rc/i.test(mockStage),
}));

const linux = { name: 'LINUX', architecture: 'DEB amd64' };
const windows = { name: 'WINDOWS', architecture: 'MSI (x86_64 Windows)' };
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
        // rpm -ihv runs only after the signature is present and verified.
        // The check runs in sh; rpm -ihv runs only after it and enforces the signature too.
        expect(command).toMatch(
          /&& sh -c '[^']+' _ package && sudo rpm -ihv --define '_pkgverify_level all' package$/,
        );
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

  /* Runs the generated check against a stub rpm: rpm 4.14.2+ decides by the exit code of
  rpm -K; older rpm also needs a verified signature line from rpm -Kv. */
  describe('RPM signature check', () => {
    const signed = '    Header V3 RSA/SHA256 Signature, key ID 29111145: OK';
    const unknownKey =
      '    Header V4 RSA/SHA512 Signature, key ID 3449b19f: NOKEY';
    const unsigned =
      '    Header SHA1 digest: OK (dd76c32050f3da3d8d1ccad65de4fee71be603a4)';
    let stubDir: string;

    beforeAll(() => {
      stubDir = mkdtempSync(join(tmpdir(), 'rpm-stub-'));
      const stub = join(stubDir, 'rpm');
      writeFileSync(
        stub,
        [
          '#!/bin/sh',
          'case "$1" in',
          '  --version) echo "RPM version $STUB_VERSION" ;;',
          '  -Kv) printf "%s\\n" "$STUB_KV" ;;',
          '  -K) exit "$STUB_K_EXIT" ;;',
          'esac',
        ].join('\n'),
      );
      chmodSync(stub, 0o755);
    });

    afterAll(() => rmSync(stubDir, { recursive: true, force: true }));

    const runCheck = (version: string, kExit: number, kv: string) => {
      const [, rpmAmd] = getCommands();
      const check = rpmAmd.match(/sh -c '[^']+' _ package/)![0];
      try {
        execSync(check, {
          shell: '/bin/sh',
          env: {
            PATH: `${stubDir}:/usr/bin:/bin`,
            STUB_VERSION: version,
            STUB_K_EXIT: String(kExit),
            STUB_KV: kv,
          },
        });
        return true;
      } catch {
        return false;
      }
    };

    it.each([
      ['6.1.0', 0, '', true],
      ['6.1.0', 1, '', false],
      ['4.16.1.3', 0, '', true],
      ['4.16.1.3', 1, signed, false],
      ['4.14.2', 0, '', true],
      ['4.14.1', 0, signed, true],
      ['4.14.1', 0, unsigned, false],
      ['4.11.3', 0, signed, true],
      ['4.11.3', 0, unsigned, false],
      ['4.11.3', 0, unknownKey, false],
      ['4.11.3', 1, signed, false],
      ['4.9.1', 0, unsigned, false],
    ])(
      'rpm %s, rpm -K exit %p, rpm -Kv %p: passes %p',
      (version, kExit, kv, passes) => {
        expect(runCheck(version, kExit, kv)).toBe(passes);
      },
    );
  });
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
      expect(keyUrls['MSI (x86_64 Windows)']).toBeUndefined();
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

describe('package file names', () => {
  afterEach(() => {
    mockPreRelease = false;
    mockStage = '';
  });

  it.each([
    [false, '', 'wazuh-agent-5.0.0.msi'],
    [false, 'rc3', 'wazuh-agent-5.0.0-rc3.msi'],
    [true, 'beta2', 'wazuh-agent-5.0.0-beta2.msi'],
  ])(
    'the Windows package of pre-release %p, stage "%s" is %s',
    (preRelease, stage, expected) => {
      mockPreRelease = preRelease;
      mockStage = stage;
      const [option] = osCommandsDefinitions.find(
        ({ name }) => name === 'WINDOWS',
      )!.options;
      expect(option.packageName({ wazuhVersion: '5.0.0' } as never)).toBe(
        expected,
      );
    },
  );
});
