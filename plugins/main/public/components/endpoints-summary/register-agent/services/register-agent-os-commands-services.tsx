import { tOptionalParameters } from '../core/config/os-commands-definitions';
import {
  IOptionalParameters,
  tOSEntryInstallCommand,
  tOSEntryLocalInstallCommand,
  tOSEntryProps,
} from '../core/register-commands/types';
import { tOperatingSystem } from '../hooks/use-register-agent-commands.test';

export const getAllOptionals = (
  optionals: IOptionalParameters<tOptionalParameters>,
  osName?: tOperatingSystem['name'],
) => {
  // create paramNameOrderList, which is an array of the keys of optionals add interface
  const paramNameOrderList: (keyof IOptionalParameters<tOptionalParameters>)[] =
    ['enrollmentToken', 'agentGroups', 'agentName', 'sslVerification'];

  if (!optionals) return '';
  let paramsText = Object.entries(paramNameOrderList).reduce(
    (acc, [key, value]) => {
      if (optionals[value]) {
        acc += `${optionals[value]} `;
      }
      return acc;
    },
    '',
  );

  return paramsText;
};

export const getAllOptionalsMacos = (
  optionals: IOptionalParameters<tOptionalParameters>,
) => {
  // create paramNameOrderList, which is an array of the keys of optionals add interface
  const paramNameOrderList: (keyof IOptionalParameters<tOptionalParameters>)[] =
    ['enrollmentToken', 'agentGroups', 'agentName', 'sslVerification'];

  if (!optionals) return '';

  const paramsValueList = [];

  paramNameOrderList.forEach(paramName => {
    if (optionals[paramName] && optionals[paramName] !== '') {
      paramsValueList.push(optionals[paramName]);
    }
  });

  if (paramsValueList.length) {
    return paramsValueList.join(' && ');
  }

  return '';
};

/******* DEB *******/

type tLinuxInstallCommand = tOSEntryInstallCommand<tOptionalParameters> & {
  gpgKeyUrl: string;
};

type tDEBInstallCommand = tLinuxInstallCommand & {
  aptSource: string;
};

const DEB_KEYRING = '/usr/share/keyrings/wazuh.asc';
const DEB_SOURCE_LIST = '/etc/apt/sources.list.d/wazuh.list';

/* Installs a package already on the endpoint, from the current folder: hosts
without Internet access cannot reach the repository the other commands use. */
export const getDEBLocalInstallCommand = (
  props: tOSEntryLocalInstallCommand<tOptionalParameters>,
) => {
  const { optionals, packageName } = props;
  return `sudo ${
    optionals && getAllOptionals(optionals)
  }dpkg -i ./${packageName}`;
};

/* dpkg checks no signature and apt does not check a local package, so the package
comes from the repository, whose signed index apt verifies. --reinstall runs the
package scripts again when that version is already installed, so a new enrollment
token is applied; on a first install it changes nothing. The repository is then
disabled, as the documentation does, so an upgrade of the system does not take the
agent past the manager version. */
const getDEBInstallCommand = (props: tDEBInstallCommand) => {
  const { optionals, wazuhVersion, gpgKeyUrl, aptSource } = props;
  return `sudo wget -qO ${DEB_KEYRING} ${gpgKeyUrl} && sudo chmod 644 ${DEB_KEYRING} && echo "deb [signed-by=${DEB_KEYRING}] ${aptSource} main" | sudo tee ${DEB_SOURCE_LIST} && sudo apt-get update && sudo ${
    optionals && getAllOptionals(optionals)
  }apt-get install --reinstall -y wazuh-agent=${wazuhVersion}-1 && sudo sed -i "s/^deb /#deb /" ${DEB_SOURCE_LIST} && sudo apt-get update`;
};

export const getDEBAMD64InstallCommand = (props: tDEBInstallCommand) =>
  getDEBInstallCommand(props);

export const getDEBARM64InstallCommand = (props: tDEBInstallCommand) =>
  getDEBInstallCommand(props);

/******* RPM *******/

/* yum checks the signature of the local package against the imported key, on every
rpm version; it runs dnf on RHEL 8+, Amazon Linux 2023 and Fedora. Disabling the
repositories keeps it from reading the system ones, as rpm -ihv does, so endpoints
that cannot reach them still install. */
const getRPMYumInstallCommand = (
  optionals: tOSEntryProps<tOptionalParameters>['optionals'],
  packagePath: string,
) =>
  `sudo ${
    optionals && getAllOptionals(optionals)
  }yum install -y --disablerepo='*' --setopt=localpkg_gpgcheck=1 ${packagePath}`;

/* Name of the key file copied next to the package, as its URL serves it. */
export const RPM_LOCAL_KEY_FILE = 'GPG-KEY-WAZUH';

export const getRPMLocalInstallCommand = (
  props: tOSEntryLocalInstallCommand<tOptionalParameters>,
) => {
  const { optionals, packageName } = props;
  return `sudo rpm --import ./${RPM_LOCAL_KEY_FILE} && ${getRPMYumInstallCommand(
    optionals,
    `./${packageName}`,
  )}`;
};

const getRPMInstallCommand = (props: tLinuxInstallCommand) => {
  const { optionals, urlPackage, packageName, gpgKeyUrl } = props;
  return `sudo rpm --import ${gpgKeyUrl} && curl -o ${packageName} ${urlPackage} && ${getRPMYumInstallCommand(
    optionals,
    `./${packageName}`,
  )}`;
};

export const getRPMAMD64InstallCommand = (props: tLinuxInstallCommand) =>
  getRPMInstallCommand(props);

export const getRPMARM64InstallCommand = (props: tLinuxInstallCommand) =>
  getRPMInstallCommand(props);

/******* Linux *******/

// Start command
export const getLinuxStartCommand = (
  _props: tOSEntryProps<tOptionalParameters>,
) => {
  return `sudo systemctl daemon-reload\nsudo systemctl enable wazuh-agent\nsudo systemctl start wazuh-agent`;
};

/******** Windows ********/

/* PowerShell does not wait for msiexec.exe, a GUI-subsystem executable, unless its output
is piped. Waiting lets the start command find the service, and the exit code shows an
install that failed silently because of /q. Start-Process is not used because it passes
the arguments as a single string, so the quotes of the PROP='value' options would reach
msiexec. */
const WINDOWS_INSTALLER_WAIT =
  '| Out-Null; if ($LASTEXITCODE -ne 0) { Write-Error "The installation failed with exit code $LASTEXITCODE." }';

export const getWindowsInstallCommand = (
  props: tOSEntryInstallCommand<tOptionalParameters>,
) => {
  const { optionals, urlPackage, packageName, name } = props;
  return `Invoke-WebRequest -Uri ${urlPackage} -OutFile \$env:tmp\\${packageName}; msiexec.exe /i \$env:tmp\\${packageName} /q ${
    optionals && getAllOptionals(optionals, name)
  }${WINDOWS_INSTALLER_WAIT}`;
};

export const getWindowsLocalInstallCommand = (
  props: tOSEntryLocalInstallCommand<tOptionalParameters>,
) => {
  const { optionals, packageName, name } = props;
  // msiexec cannot open a package given as .\<file>
  return `msiexec.exe /i ${packageName} /q ${
    optionals && getAllOptionals(optionals, name)
  }${WINDOWS_INSTALLER_WAIT}`;
};

export const getWindowsStartCommand = (
  _props: tOSEntryProps<tOptionalParameters>,
) => {
  return `NET START Wazuh`;
};

/******** MacOS ********/

export const transformOptionalsParamatersMacOSCommand = (command: string) => {
  return command
    .replace(/\' ([a-zA-Z])/g, "' && $1") // Separate environment variables with &&
    .replace(/\"/g, '\\"') // Escape double quotes
    .trim();
};

/* The installer reads its settings from /tmp/wazuh_envs, so the command writes
them there before it runs. */
export const getMacOsLocalInstallCommand = (
  props: tOSEntryLocalInstallCommand<tOptionalParameters>,
) => {
  const { optionals, packageName } = props;

  // Set macOS installation script with environment variables
  const optionalsText = optionals && getAllOptionalsMacos(optionals);
  const macOSInstallationOptions = transformOptionalsParamatersMacOSCommand(
    optionalsText || '',
  );

  // If no variables are set, the echo will be empty
  const macOSInstallationSetEnvVariablesScript = macOSInstallationOptions
    ? `echo "${macOSInstallationOptions}" > /tmp/wazuh_envs && `
    : ``;

  // Merge environment variables with installation script
  return `${macOSInstallationSetEnvVariablesScript}sudo installer -pkg ./${packageName} -target /`;
};

export const getMacOsInstallCommand = (
  props: tOSEntryInstallCommand<tOptionalParameters>,
) => {
  const { urlPackage, packageName } = props;
  return `curl -so ${packageName} ${urlPackage} && ${getMacOsLocalInstallCommand(
    props,
  )}`;
};

export const getMacosStartCommand = (
  _props: tOSEntryProps<tOptionalParameters>,
) => {
  return 'sudo launchctl load /Library/LaunchDaemons/com.wazuh.agent.plist';
};
