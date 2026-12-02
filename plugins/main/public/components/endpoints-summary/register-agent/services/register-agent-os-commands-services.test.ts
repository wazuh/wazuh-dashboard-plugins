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
      serverAddress: "WAZUH_MANAGER_ENDPOINT='1.1.1.1:1517/wazuh-manager/'",
      wazuhPassword: "WAZUH_REGISTRATION_PASSWORD='<CUSTOM_PASSWORD>'",
      sslVerification: "WAZUH_SSL_VERIFICATION='none'",
    },
    urlPackage: 'https://test.com/agent.deb',
    wazuhVersion: '4.8.0',
    gpgKeyUrl: 'https://test.com/GPG-KEY',
    aptSource: 'https://test.com/apt stable',
  };
});

const debImportKey =
  'sudo wget -qO /usr/share/keyrings/wazuh.asc https://test.com/GPG-KEY && sudo chmod 644 /usr/share/keyrings/wazuh.asc';
// The package is installed only when it matches the SHA-256 of the index apt verified.
const debVerify = (pkg: string) =>
  `d=$(mktemp -d) && chmod 755 $d && echo "deb [signed-by=/usr/share/keyrings/wazuh.asc] https://test.com/apt stable main" > $d/wazuh.list && echo "Dir::Etc::SourceList \\"$d/wazuh.list\\"; Dir::Etc::SourceParts \\"$d/lists\\"; Dir::State::Lists \\"$d/lists\\"; Dir::Cache \\"$d\\";" > $d/apt.conf && sudo mkdir -m 755 $d/lists $d/lists/partial && sudo apt-get update -qq -c $d/apt.conf && echo "$(sudo apt-cache -c $d/apt.conf show wazuh-agent | awk -v f=/${pkg} '/^Filename:/{x=substr($2,length($2)-length(f)+1)==f} /^$/{x=0} x&&/^SHA256:/{print $2}')  ${pkg}" | sha256sum -c --quiet && sudo rm -rf $d`;
const rpmImportKey = 'sudo rpm --import https://test.com/GPG-KEY';
// The package is installed only when its signature is present and verified.
const rpmVerify = (pkg: string) =>
  `sh -c 'rpm -K --define "_pkgverify_level all" "$1" && case "$(LC_ALL=C rpm --version)" in *" 4."[0-9].*|*" 4.1"[0-3].*|*" 4.14."[01]|*" 4.14."[01].*) LC_ALL=C rpm -Kv "$1" | grep -q "Signature, key ID [0-9a-f]*: OK";; esac' _ ${pkg}`;

describe('getAllOptionals', () => {
  it('should return empty string if optionals is falsy', () => {
    const result = getAllOptionals(null);
    expect(result).toBe('');
  });

  it('should return the correct paramsText', () => {
    const optionals = {
      serverAddress: 'localhost',
      wazuhPassword: 'password',
      agentGroups: 'group1',
      agentName: 'agent1',
      sslVerification: 'sslVerification',
    };
    const result = getAllOptionals(optionals, 'linux');
    expect(result).toBe('localhost password group1 agent1 sslVerification ');
  });
});

describe('getDEBAMD64InstallCommand', () => {
  it('should return the correct install command', () => {
    const props = {
      optionals: {
        serverAddress: 'localhost',
        wazuhPassword: 'password',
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
      `${debImportKey} && wget https://example.com/package.deb && ${debVerify(
        'wazuh-agent_4.0.0-beta2_amd64.deb',
      )} && sudo localhost password group1 agent1 dpkg -i ./wazuh-agent_4.0.0-beta2_amd64.deb`,
    );
  });
});

describe('getDEBAMD64InstallCommand', () => {
  it('should return the correct command', () => {
    test.packageName = `wazuh-agent_${test.wazuhVersion}-beta2_amd64.deb`;
    let expected = `${debImportKey} && wget ${test.urlPackage} && ${debVerify(
      test.packageName,
    )} && sudo ${test.optionals.serverAddress} ${
      test.optionals.wazuhPassword
    } ${test.optionals.agentGroups} ${test.optionals.agentName} ${
      test.optionals.sslVerification
    } dpkg -i ./${test.packageName}`;
    const withAllOptionals = getDEBAMD64InstallCommand(test);
    expect(withAllOptionals).toEqual(expected);

    delete test.optionals.wazuhPassword;
    delete test.optionals.agentName;
    delete test.optionals.sslVerification;

    expected = `${debImportKey} && wget ${test.urlPackage} && ${debVerify(
      test.packageName,
    )} && sudo ${test.optionals.serverAddress} ${
      test.optionals.agentGroups
    } dpkg -i ./${test.packageName}`;
    const withServerAddresAndAgentGroupsOptions =
      getDEBAMD64InstallCommand(test);
    expect(withServerAddresAndAgentGroupsOptions).toEqual(expected);
  });
});

describe('getDEBARM64InstallCommand', () => {
  it('should return the correct command', () => {
    test.packageName = `wazuh-agent_${test.wazuhVersion}-beta2_arm64.deb`;
    let expected = `${debImportKey} && wget ${test.urlPackage} && ${debVerify(
      test.packageName,
    )} && sudo ${test.optionals.serverAddress} ${
      test.optionals.wazuhPassword
    } ${test.optionals.agentGroups} ${test.optionals.agentName} ${
      test.optionals.sslVerification
    } dpkg -i ./${test.packageName}`;
    const withAllOptionals = getDEBARM64InstallCommand(test);
    expect(withAllOptionals).toEqual(expected);

    delete test.optionals.wazuhPassword;
    delete test.optionals.agentName;
    delete test.optionals.sslVerification;

    expected = `${debImportKey} && wget ${test.urlPackage} && ${debVerify(
      test.packageName,
    )} && sudo ${test.optionals.serverAddress} ${
      test.optionals.agentGroups
    } dpkg -i ./${test.packageName}`;
    const withServerAddresAndAgentGroupsOptions =
      getDEBARM64InstallCommand(test);
    expect(withServerAddresAndAgentGroupsOptions).toEqual(expected);
  });
});

describe('getRPMAMD64InstallCommand', () => {
  it('should return the correct command', () => {
    test.packageName = `wazuh-agent-${test.wazuhVersion}-beta2.x86_64.rpm`;
    let expected = `${rpmImportKey} && curl -o ${test.packageName} ${
      test.urlPackage
    } && ${rpmVerify(test.packageName)} && sudo ${
      test.optionals.serverAddress
    } ${test.optionals.wazuhPassword} ${test.optionals.agentGroups} ${
      test.optionals.agentName
    } ${
      test.optionals.sslVerification
    } rpm -ihv --define '_pkgverify_level all' ${test.packageName}`;
    const withAllOptionals = getRPMAMD64InstallCommand(test);
    expect(withAllOptionals).toEqual(expected);

    delete test.optionals.wazuhPassword;
    delete test.optionals.agentName;
    delete test.optionals.sslVerification;

    expected = `${rpmImportKey} && curl -o ${test.packageName} ${
      test.urlPackage
    } && ${rpmVerify(test.packageName)} && sudo ${
      test.optionals.serverAddress
    } ${test.optionals.agentGroups} rpm -ihv --define '_pkgverify_level all' ${
      test.packageName
    }`;
    const withServerAddresAndAgentGroupsOptions =
      getRPMAMD64InstallCommand(test);
    expect(withServerAddresAndAgentGroupsOptions).toEqual(expected);
  });
});

describe('getRPMARM64InstallCommand', () => {
  it('should return the correct command', () => {
    test.packageName = `wazuh-agent-${test.wazuhVersion}-beta2.aarch64.rpm`;
    let expected = `${rpmImportKey} && curl -o ${test.packageName} ${
      test.urlPackage
    } && ${rpmVerify(test.packageName)} && sudo ${
      test.optionals.serverAddress
    } ${test.optionals.wazuhPassword} ${test.optionals.agentGroups} ${
      test.optionals.agentName
    } ${
      test.optionals.sslVerification
    } rpm -ihv --define '_pkgverify_level all' ${test.packageName}`;
    const withAllOptionals = getRPMARM64InstallCommand(test);
    expect(withAllOptionals).toEqual(expected);

    delete test.optionals.wazuhPassword;
    delete test.optionals.agentName;
    delete test.optionals.sslVerification;

    expected = `${rpmImportKey} && curl -o ${test.packageName} ${
      test.urlPackage
    } && ${rpmVerify(test.packageName)} && sudo ${
      test.optionals.serverAddress
    } ${test.optionals.agentGroups} rpm -ihv --define '_pkgverify_level all' ${
      test.packageName
    }`;
    const withServerAddresAndAgentGroupsOptions =
      getRPMARM64InstallCommand(test);
    expect(withServerAddresAndAgentGroupsOptions).toEqual(expected);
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
    let expected = `Invoke-WebRequest -Uri ${test.urlPackage} -OutFile \$env:tmp\\${test.packageName}; msiexec.exe /i \$env:tmp\\${test.packageName} /q ${test.optionals.serverAddress} ${test.optionals.wazuhPassword} ${test.optionals.agentGroups} ${test.optionals.agentName} ${test.optionals.sslVerification} ${windowsInstallerWait}`;

    const withAllOptionals = getWindowsInstallCommand(test);
    expect(withAllOptionals).toEqual(expected);

    delete test.optionals.wazuhPassword;
    delete test.optionals.agentName;
    delete test.optionals.sslVerification;

    expected = `Invoke-WebRequest -Uri ${test.urlPackage} -OutFile \$env:tmp\\${test.packageName}; msiexec.exe /i \$env:tmp\\${test.packageName} /q ${test.optionals.serverAddress} ${test.optionals.agentGroups} ${windowsInstallerWait}`;
    const withServerAddresAndAgentGroupsOptions =
      getWindowsInstallCommand(test);

    expect(withServerAddresAndAgentGroupsOptions).toEqual(expected);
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
      serverAddress: 'localhost',
      agentGroups: 'group1',
      agentName: 'agent1',
      wazuhPassword: 'password',
      sslVerification: 'sslVerification',
    };
    const result = getAllOptionalsMacos(optionals);
    expect(result).toBe(
      'localhost && group1 && agent1 && password && sslVerification',
    );
  });
});

describe('transformOptionalsParamatersMacOSCommand', () => {
  it('should transform the command correctly', () => {
    const command =
      "' serverAddress && agentGroups && agentName && wazuhPassword";
    const result = transformOptionalsParamatersMacOSCommand(command);
    expect(result).toBe(
      "' && serverAddress && agentGroups && agentName && wazuhPassword",
    );
  });
});

describe('getMacOsInstallCommand', () => {
  it('should return the correct macOS installation script', () => {
    test.packageName = `wazuh-agent-${test.wazuhVersion}-beta2.intel64.pkg`;
    let expected = `curl -so ${test.packageName} ${test.urlPackage} && echo "${test.optionals.serverAddress} && ${test.optionals.agentGroups} && ${test.optionals.agentName} && ${test.optionals.wazuhPassword} && ${test.optionals.sslVerification}\" > /tmp/wazuh_envs && sudo installer -pkg ./${test.packageName} -target /`;

    const withAllOptionals = getMacOsInstallCommand(test);
    expect(withAllOptionals).toEqual(expected);

    delete test.optionals.wazuhPassword;
    delete test.optionals.agentName;
    delete test.optionals.sslVerification;
    expected = `curl -so ${test.packageName} ${test.urlPackage} && echo "${test.optionals.serverAddress} && ${test.optionals.agentGroups}" > /tmp/wazuh_envs && sudo installer -pkg ./${test.packageName} -target /`;

    const withServerAddresAndAgentGroupsOptions = getMacOsInstallCommand(test);
    expect(withServerAddresAndAgentGroupsOptions).toEqual(expected);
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
  const serverAddress = "WAZUH_MANAGER_ENDPOINT='1.1.1.1:1517/wazuh-manager/'";
  const sslVerificationOff = "WAZUH_SSL_VERIFICATION='none'";

  const states = {
    'verification on': { serverAddress },
    'verification off': { serverAddress, sslVerification: sslVerificationOff },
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
    });
    expect(result).toEqual(
      `${debImportKey} && wget https://example.com/package.deb && ${debVerify(
        'wazuh-agent_5.0.0_amd64.deb',
      )} && sudo ${serverAddress} ${
        expectedTail[state]
      }dpkg -i ./wazuh-agent_5.0.0_amd64.deb`,
    );
  });

  it.each(Object.keys(states))('DEB aarch64 - %s', state => {
    const result = getDEBARM64InstallCommand({
      optionals: states[state],
      urlPackage: 'https://example.com/package.deb',
      gpgKeyUrl: 'https://test.com/GPG-KEY',
      aptSource: 'https://test.com/apt stable',
      packageName: 'wazuh-agent_5.0.0_arm64.deb',
    });
    expect(result).toEqual(
      `${debImportKey} && wget https://example.com/package.deb && ${debVerify(
        'wazuh-agent_5.0.0_arm64.deb',
      )} && sudo ${serverAddress} ${
        expectedTail[state]
      }dpkg -i ./wazuh-agent_5.0.0_arm64.deb`,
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
      `${rpmImportKey} && curl -o wazuh-agent-5.0.0.x86_64.rpm https://example.com/package.rpm && ${rpmVerify(
        'wazuh-agent-5.0.0.x86_64.rpm',
      )} && sudo ${serverAddress} ${
        expectedTail[state]
      }rpm -ihv --define '_pkgverify_level all' wazuh-agent-5.0.0.x86_64.rpm`,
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
      `${rpmImportKey} && curl -o wazuh-agent-5.0.0.aarch64.rpm https://example.com/package.rpm && ${rpmVerify(
        'wazuh-agent-5.0.0.aarch64.rpm',
      )} && sudo ${serverAddress} ${
        expectedTail[state]
      }rpm -ihv --define '_pkgverify_level all' wazuh-agent-5.0.0.aarch64.rpm`,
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
      `Invoke-WebRequest -Uri https://example.com/package.msi -OutFile $env:tmp\\wazuh-agent-5.0.0.msi; msiexec.exe /i $env:tmp\\wazuh-agent-5.0.0.msi /q ${serverAddress} ${expectedTail[state]}${windowsInstallerWait}`,
    );
  });

  /* macOS joins the variables with && into /tmp/wazuh_envs instead of
  prefixing them to the installer call. */
  const expectedMacosEnvs = {
    'verification on': serverAddress,
    'verification off': `${serverAddress} && ${sslVerificationOff}`,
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

  it('ends the DEB download command with the local install command', () => {
    test.packageName = 'wazuh-agent_5.0.0_amd64.deb';
    expect(
      getDEBAMD64InstallCommand(test).endsWith(
        ` && ${getDEBLocalInstallCommand(test)}`,
      ),
    ).toBe(true);
  });

  // The key file is copied with the package; the package is installed only if verified.
  it('installs an RPM package from the current folder', () => {
    test.packageName = 'wazuh-agent-5.0.0.x86_64.rpm';
    expect(getRPMLocalInstallCommand(test)).toBe(
      `sudo rpm --import ./GPG-KEY-WAZUH && ${rpmVerify(
        './wazuh-agent-5.0.0.x86_64.rpm',
      )} && sudo WAZUH_ENROLLMENT_TOKEN='token' WAZUH_AGENT_NAME='test' rpm -ihv --define '_pkgverify_level all' ./wazuh-agent-5.0.0.x86_64.rpm`,
    );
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
