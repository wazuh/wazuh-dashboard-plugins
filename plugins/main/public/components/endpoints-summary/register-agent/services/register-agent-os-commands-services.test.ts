import {
  getAllOptionals,
  getAllOptionalsMacos,
  getDEBAMD64InstallCommand,
  getDEBARM64InstallCommand,
  getDEBLocalInstallCommand,
  getLinuxStartCommand,
  getMacOsInstallCommand,
  getMacOsLocalInstallCommand,
  getMacosStartCommand,
  getRPMAMD64InstallCommand,
  getRPMARM64InstallCommand,
  getRPMLocalInstallCommand,
  getWindowsInstallCommand,
  getWindowsLocalInstallCommand,
  getWindowsStartCommand,
  transformOptionalsParamatersMacOSCommand,
} from './register-agent-os-commands-services';

let test: any;

/* The Windows install command waits for msiexec and reports a failed exit code, so the
start command that follows finds the service. */
const windowsInstallerWait =
  '| Out-Null; if ($LASTEXITCODE -ne 0) { Write-Error "The installation failed with exit code $LASTEXITCODE." }';

beforeEach(() => {
  test = {
    optionals: {
      agentGroups: "WAZUH_AGENT_GROUP='default'",
      agentName: "WAZUH_AGENT_NAME='test'",
      enrollmentToken: "WAZUH_ENROLLMENT_TOKEN='token'",
      sslVerification: "WAZUH_SSL_VERIFICATION='none'",
    },
    urlPackage: 'https://test.com/agent.deb',
    wazuhVersion: '4.8.0',
    gpgKeyUrl: 'https://test.com/GPG-KEY',
    aptSource: 'https://test.com/apt stable',
  };
});

// apt verifies the signed index of the repository, then the repository is disabled.
const debRepository =
  'sudo wget -qO /usr/share/keyrings/wazuh.asc https://test.com/GPG-KEY && sudo chmod 644 /usr/share/keyrings/wazuh.asc && echo "deb [signed-by=/usr/share/keyrings/wazuh.asc] https://test.com/apt stable main" | sudo tee /etc/apt/sources.list.d/wazuh.list && sudo apt-get update';
const debDisableRepository =
  'sudo sed -i "s/^deb /#deb /" /etc/apt/sources.list.d/wazuh.list && sudo apt-get update';
const debInstall = (version: string, variables: string) =>
  `${debRepository} && sudo ${variables}apt-get install --reinstall -y wazuh-agent=${version}-1 && ${debDisableRepository}`;
const rpmImportKey = 'sudo rpm --import https://test.com/GPG-KEY';
// yum installs the package only when its signature is verified with the imported key.
const rpmInstall = (pkg: string, variables: string) =>
  `sudo ${variables}yum install -y --disablerepo='*' --setopt=localpkg_gpgcheck=1 ./${pkg}`;

describe('getAllOptionals', () => {
  it('should return empty string if optionals is falsy', () => {
    const result = getAllOptionals(null);
    expect(result).toBe('');
  });

  it('should return the correct paramsText', () => {
    const optionals = {
      enrollmentToken: 'token',
      agentGroups: 'group1',
      agentName: 'agent1',
      sslVerification: 'sslVerification',
    };
    const result = getAllOptionals(optionals, 'linux');
    expect(result).toBe('token group1 agent1 sslVerification ');
  });
});

describe('getDEBAMD64InstallCommand', () => {
  it('should return the correct install command', () => {
    const props = {
      optionals: {
        enrollmentToken: 'token',
        agentGroups: 'group1',
        agentName: 'agent1',
      },
      urlPackage: 'https://example.com/package.deb',
      packageName: 'wazuh-agent_4.0.0-beta2_amd64.deb',
      wazuhVersion: '4.0.0',
      gpgKeyUrl: 'https://test.com/GPG-KEY',
      aptSource: 'https://test.com/apt stable',
    };
    const result = getDEBAMD64InstallCommand(props);
    expect(result).toBe(
      `${debRepository} && sudo token group1 agent1 apt-get install --reinstall -y wazuh-agent=4.0.0-1 && ${debDisableRepository}`,
    );
  });

  // The package comes from the repository, so the command downloads no file.
  it('installs the version of the server from the repository', () => {
    test.packageName = `wazuh-agent_${test.wazuhVersion}-beta2_amd64.deb`;
    const result = getDEBAMD64InstallCommand(test);
    expect(result).not.toContain(test.urlPackage);
    expect(result).not.toContain('dpkg');
    expect(result).toContain(
      'apt-get install --reinstall -y wazuh-agent=4.8.0-1 ',
    );
  });
});

describe.each([
  ['getDEBAMD64InstallCommand', getDEBAMD64InstallCommand, 'amd64'],
  ['getDEBARM64InstallCommand', getDEBARM64InstallCommand, 'arm64'],
])('%s', (_, getCommand, architecture) => {
  it('should return the correct command', () => {
    test.packageName = `wazuh-agent_${test.wazuhVersion}-beta2_${architecture}.deb`;
    const { enrollmentToken, agentGroups, agentName, sslVerification } =
      test.optionals;
    expect(getCommand(test)).toEqual(
      debInstall(
        test.wazuhVersion,
        `${enrollmentToken} ${agentGroups} ${agentName} ${sslVerification} `,
      ),
    );
    delete test.optionals.agentName;
    delete test.optionals.sslVerification;

    expect(getCommand(test)).toEqual(
      debInstall(test.wazuhVersion, `${enrollmentToken} ${agentGroups} `),
    );
  });
});

describe.each([
  ['getRPMAMD64InstallCommand', getRPMAMD64InstallCommand, 'x86_64'],
  ['getRPMARM64InstallCommand', getRPMARM64InstallCommand, 'aarch64'],
])('%s', (_, getCommand, architecture) => {
  it('should return the correct command', () => {
    test.packageName = `wazuh-agent-${test.wazuhVersion}-beta2.${architecture}.rpm`;
    const { enrollmentToken, agentGroups, agentName, sslVerification } =
      test.optionals;
    const download = `${rpmImportKey} && curl -o ${test.packageName} ${test.urlPackage}`;
    expect(getCommand(test)).toEqual(
      `${download} && ${rpmInstall(
        test.packageName,
        `${enrollmentToken} ${agentGroups} ${agentName} ${sslVerification} `,
      )}`,
    );
    delete test.optionals.agentName;
    delete test.optionals.sslVerification;

    expect(getCommand(test)).toEqual(
      `${download} && ${rpmInstall(
        test.packageName,
        `${enrollmentToken} ${agentGroups} `,
      )}`,
    );
  });
});

describe('getLinuxStartCommand', () => {
  it('returns the correct start command for Linux', () => {
    const startCommand = getLinuxStartCommand({});
    const expectedCommand =
      'sudo systemctl daemon-reload\nsudo systemctl enable wazuh-agent\nsudo systemctl start wazuh-agent';

    expect(startCommand).toEqual(expectedCommand);
  });
});

// Windows

describe('getWindowsInstallCommand', () => {
  it('should return the correct install command', () => {
    test.packageName = `wazuh-agent-${test.wazuhVersion}-beta2.msi`;
    let expected = `Invoke-WebRequest -Uri ${test.urlPackage} -OutFile $env:tmp\\${test.packageName}; msiexec.exe /i $env:tmp\\${test.packageName} /q ${test.optionals.enrollmentToken} ${test.optionals.agentGroups} ${test.optionals.agentName} ${test.optionals.sslVerification} ${windowsInstallerWait}`;

    const withAllOptionals = getWindowsInstallCommand(test);
    expect(withAllOptionals).toEqual(expected);
    delete test.optionals.agentName;
    delete test.optionals.sslVerification;

    expected = `Invoke-WebRequest -Uri ${test.urlPackage} -OutFile $env:tmp\\${test.packageName}; msiexec.exe /i $env:tmp\\${test.packageName} /q ${test.optionals.enrollmentToken} ${test.optionals.agentGroups} ${windowsInstallerWait}`;
    const withTokenAndAgentGroupsOptions = getWindowsInstallCommand(test);

    expect(withTokenAndAgentGroupsOptions).toEqual(expected);
  });
});

describe('getWindowsStartCommand', () => {
  it('should return the correct start command', () => {
    const expectedCommand = 'NET START Wazuh';

    const result = getWindowsStartCommand({});

    expect(result).toEqual(expectedCommand);
  });
});

// MacOS

describe('getAllOptionalsMacos', () => {
  it('should return empty string if optionals is falsy', () => {
    const result = getAllOptionalsMacos(null);
    expect(result).toBe('');
  });

  it('should return the correct paramsValueList', () => {
    const optionals = {
      enrollmentToken: 'token',
      agentGroups: 'group1',
      agentName: 'agent1',
      sslVerification: 'sslVerification',
    };
    const result = getAllOptionalsMacos(optionals);
    expect(result).toBe('token && group1 && agent1 && sslVerification');
  });
});

describe('transformOptionalsParamatersMacOSCommand', () => {
  it('should transform the command correctly', () => {
    const command = "' enrollmentToken && agentGroups && agentName";
    const result = transformOptionalsParamatersMacOSCommand(command);
    expect(result).toBe("' && enrollmentToken && agentGroups && agentName");
  });
});

describe('getMacOsInstallCommand', () => {
  it('should return the correct macOS installation script', () => {
    test.packageName = `wazuh-agent-${test.wazuhVersion}-beta2.intel64.pkg`;
    let expected = `curl -so ${test.packageName} ${test.urlPackage} && echo "${test.optionals.enrollmentToken} && ${test.optionals.agentGroups} && ${test.optionals.agentName} && ${test.optionals.sslVerification}" > /tmp/wazuh_envs && sudo installer -pkg ./${test.packageName} -target /`;

    const withAllOptionals = getMacOsInstallCommand(test);
    expect(withAllOptionals).toEqual(expected);
    delete test.optionals.agentName;
    delete test.optionals.sslVerification;
    expected = `curl -so ${test.packageName} ${test.urlPackage} && echo "${test.optionals.enrollmentToken} && ${test.optionals.agentGroups}" > /tmp/wazuh_envs && sudo installer -pkg ./${test.packageName} -target /`;

    const withTokenAndAgentGroupsOptions = getMacOsInstallCommand(test);
    expect(withTokenAndAgentGroupsOptions).toEqual(expected);
  });
});

describe('getMacosStartCommand', () => {
  it('returns the correct start command for macOS', () => {
    const startCommand = getMacosStartCommand({});
    expect(startCommand).toEqual(
      'sudo launchctl load /Library/LaunchDaemons/com.wazuh.agent.plist',
    );
  });
});

// SSL verification

/* The two states the wizard can produce. Verification is on by default and
the agent already verifies on its own, so that state contributes no token at
all; only the explicit opt-out reaches the command. */
describe('SSL verification states', () => {
  const enrollmentToken = "WAZUH_ENROLLMENT_TOKEN='token'";
  const sslVerificationOff = "WAZUH_SSL_VERIFICATION='none'";

  const states = {
    'verification on': { enrollmentToken },
    'verification off': {
      enrollmentToken,
      sslVerification: sslVerificationOff,
    },
  };

  const expectedTail = {
    'verification on': '',
    'verification off': `${sslVerificationOff} `,
  };

  it.each(Object.keys(states))('DEB amd64 - %s', state => {
    const result = getDEBAMD64InstallCommand({
      optionals: states[state],
      urlPackage: 'https://example.com/package.deb',
      gpgKeyUrl: 'https://test.com/GPG-KEY',
      aptSource: 'https://test.com/apt stable',
      packageName: 'wazuh-agent_5.0.0_amd64.deb',
      wazuhVersion: '5.0.0',
    });
    expect(result).toEqual(
      debInstall('5.0.0', `${enrollmentToken} ${expectedTail[state]}`),
    );
  });

  it.each(Object.keys(states))('DEB aarch64 - %s', state => {
    const result = getDEBARM64InstallCommand({
      optionals: states[state],
      urlPackage: 'https://example.com/package.deb',
      gpgKeyUrl: 'https://test.com/GPG-KEY',
      aptSource: 'https://test.com/apt stable',
      packageName: 'wazuh-agent_5.0.0_arm64.deb',
      wazuhVersion: '5.0.0',
    });
    expect(result).toEqual(
      debInstall('5.0.0', `${enrollmentToken} ${expectedTail[state]}`),
    );
  });

  it.each(Object.keys(states))('RPM amd64 - %s', state => {
    const result = getRPMAMD64InstallCommand({
      optionals: states[state],
      urlPackage: 'https://example.com/package.rpm',
      gpgKeyUrl: 'https://test.com/GPG-KEY',
      packageName: 'wazuh-agent-5.0.0.x86_64.rpm',
    });
    expect(result).toEqual(
      `${rpmImportKey} && curl -o wazuh-agent-5.0.0.x86_64.rpm https://example.com/package.rpm && ${rpmInstall(
        'wazuh-agent-5.0.0.x86_64.rpm',
        `${enrollmentToken} ${expectedTail[state]}`,
      )}`,
    );
  });

  it.each(Object.keys(states))('RPM aarch64 - %s', state => {
    const result = getRPMARM64InstallCommand({
      optionals: states[state],
      urlPackage: 'https://example.com/package.rpm',
      gpgKeyUrl: 'https://test.com/GPG-KEY',
      packageName: 'wazuh-agent-5.0.0.aarch64.rpm',
    });
    expect(result).toEqual(
      `${rpmImportKey} && curl -o wazuh-agent-5.0.0.aarch64.rpm https://example.com/package.rpm && ${rpmInstall(
        'wazuh-agent-5.0.0.aarch64.rpm',
        `${enrollmentToken} ${expectedTail[state]}`,
      )}`,
    );
  });

  it.each(Object.keys(states))('Windows MSI - %s', state => {
    const result = getWindowsInstallCommand({
      optionals: states[state],
      urlPackage: 'https://example.com/package.msi',
      packageName: 'wazuh-agent-5.0.0.msi',
      name: 'windows',
    });
    expect(result).toEqual(
      `Invoke-WebRequest -Uri https://example.com/package.msi -OutFile $env:tmp\\wazuh-agent-5.0.0.msi; msiexec.exe /i $env:tmp\\wazuh-agent-5.0.0.msi /q ${enrollmentToken} ${expectedTail[state]}${windowsInstallerWait}`,
    );
  });

  /* macOS joins the variables with && into /tmp/wazuh_envs instead of
  prefixing them to the installer call. */
  const expectedMacosEnvs = {
    'verification on': enrollmentToken,
    'verification off': `${enrollmentToken} && ${sslVerificationOff}`,
  };

  it.each(Object.keys(states))('macOS - %s', state => {
    const result = getMacOsInstallCommand({
      optionals: states[state],
      urlPackage: 'https://example.com/package.pkg',
      packageName: 'wazuh-agent-5.0.0.intel64.pkg',
    });
    expect(result).toEqual(
      `curl -so wazuh-agent-5.0.0.intel64.pkg https://example.com/package.pkg && echo "${expectedMacosEnvs[state]}" > /tmp/wazuh_envs && sudo installer -pkg ./wazuh-agent-5.0.0.intel64.pkg -target /`,
    );
  });
});

/* Hosts without Internet access install a package already copied to them, so the
commands download nothing and take the package from the current folder. */
describe('local package install commands', () => {
  beforeEach(() => {
    test.optionals = {
      enrollmentToken: "WAZUH_ENROLLMENT_TOKEN='token'",
      agentName: "WAZUH_AGENT_NAME='test'",
    };
  });

  it('installs a DEB package from the current folder', () => {
    test.packageName = 'wazuh-agent_5.0.0_amd64.deb';
    expect(getDEBLocalInstallCommand(test)).toBe(
      "sudo WAZUH_ENROLLMENT_TOKEN='token' WAZUH_AGENT_NAME='test' dpkg -i ./wazuh-agent_5.0.0_amd64.deb",
    );
  });

  // The key file is copied with the package; the package is installed only if verified.
  it('installs an RPM package from the current folder', () => {
    test.packageName = 'wazuh-agent-5.0.0.x86_64.rpm';
    expect(getRPMLocalInstallCommand(test)).toBe(
      `sudo rpm --import ./GPG-KEY-WAZUH && ${rpmInstall(
        'wazuh-agent-5.0.0.x86_64.rpm',
        "WAZUH_ENROLLMENT_TOKEN='token' WAZUH_AGENT_NAME='test' ",
      )}`,
    );
  });

  it('ends the RPM download command with the same install as the local one', () => {
    test.packageName = 'wazuh-agent-5.0.0.x86_64.rpm';
    const localInstall = getRPMLocalInstallCommand(test).replace(
      'sudo rpm --import ./GPG-KEY-WAZUH && ',
      '',
    );
    expect(
      getRPMAMD64InstallCommand(test).endsWith(` && ${localInstall}`),
    ).toBe(true);
  });

  it('installs an MSI package from the current folder', () => {
    test.packageName = 'wazuh-agent-5.0.0.msi';
    expect(getWindowsLocalInstallCommand(test)).toBe(
      `msiexec.exe /i .\\wazuh-agent-5.0.0.msi /q WAZUH_ENROLLMENT_TOKEN='token' WAZUH_AGENT_NAME='test' ${windowsInstallerWait}`,
    );
  });

  it('installs a macOS package from the current folder', () => {
    test.packageName = 'wazuh-agent-5.0.0.intel64.pkg';
    const expected = `echo "WAZUH_ENROLLMENT_TOKEN='token' && WAZUH_AGENT_NAME='test'" > /tmp/wazuh_envs && sudo installer -pkg ./wazuh-agent-5.0.0.intel64.pkg -target /`;
    expect(getMacOsLocalInstallCommand(test)).toBe(expected);
    expect(getMacOsInstallCommand(test)).toBe(
      `curl -so ${test.packageName} ${test.urlPackage} && ${expected}`,
    );
  });

  it.each([
    getDEBLocalInstallCommand,
    getRPMLocalInstallCommand,
    getWindowsLocalInstallCommand,
    getMacOsLocalInstallCommand,
  ])('downloads nothing (%#)', getCommand => {
    test.packageName = 'package';
    const command = getCommand(test);
    expect(command).not.toContain('https://');
    expect(command).not.toMatch(/wget|curl|Invoke-WebRequest|apt-get/);
  });
});
