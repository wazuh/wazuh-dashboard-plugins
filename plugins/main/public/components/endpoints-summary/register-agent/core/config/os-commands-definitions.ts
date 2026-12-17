import {
  getLinuxStartCommand,
  getMacOsInstallCommand,
  getMacosStartCommand,
  getWindowsInstallCommand,
  getWindowsStartCommand,
  getDEBAMD64InstallCommand,
  getRPMAMD64InstallCommand,
  getRPMARM64InstallCommand,
  getDEBARM64InstallCommand,
  getDEBLocalInstallCommand,
  getRPMLocalInstallCommand,
  getWindowsLocalInstallCommand,
  getMacOsLocalInstallCommand,
} from '../../services/register-agent-os-commands-services';
import { IOSDefinition, tOptionalParams } from '../register-commands/types';
import { PLUGIN_MAJOR_VERSION } from '../../../../../../common/constants';
import {
  getWazuhStage,
  hasStageInPackageName,
  isWazuhPreRelease,
} from '../../../../../kibana-services';

// Defined OS combinations

/** Linux options **/
export interface ILinuxAMDRPM {
  name: 'LINUX';
  architecture: 'RPM amd64';
}

export interface ILinuxAARCHRPM {
  name: 'LINUX';
  architecture: 'RPM aarch64';
}

export interface ILinuxAMDDEB {
  name: 'LINUX';
  architecture: 'DEB amd64';
}

export interface ILinuxAARCHDEB {
  name: 'LINUX';
  architecture: 'DEB aarch64';
}

type ILinuxOSTypes =
  | ILinuxAMDRPM
  | ILinuxAARCHRPM
  | ILinuxAMDDEB
  | ILinuxAARCHDEB;

/** Windows options **/
export interface IWindowsOSTypes {
  name: 'WINDOWS';
  architecture: 'MSI (x86_64 Windows)';
}

/** MacOS options **/
export interface IMacOSIntel {
  name: 'macOS';
  architecture: 'Intel';
}

export interface IMacOSApple {
  name: 'macOS';
  architecture: 'Apple silicon';
}

type IMacOSTypes = IMacOSApple | IMacOSIntel;

export type tOperatingSystem = ILinuxOSTypes | IMacOSTypes | IWindowsOSTypes;

export type tOptionalParameters =
  | 'enrollmentToken'
  | 'agentName'
  | 'agentGroups'
  | 'sslVerification';

///////////////////////////////////////////////////////////////////
/// Package repository helpers (evaluated lazily at call time)
///////////////////////////////////////////////////////////////////

/**
 * Build qualifier appended to the package filename.
 * Pre-release and release candidate builds use the stage label (e.g. "beta2", "rc3").
 * Production builds do not append any qualifier.
 * Evaluated lazily so the value from injectedMetadata is available.
 */
const getPackageBuildQualifier = () =>
  hasStageInPackageName() ? `-${getWazuhStage()}` : '';

/**
 * Base URL for the package repository.
 * Pre-release builds point to the staging server under /pre-release/.
 * Production builds point to the official packages server under /production/.
 * Evaluated lazily so the value from injectedMetadata is available.
 */
const getPackagesBaseUrl = () =>
  isWazuhPreRelease()
    ? `https://packages-staging.xdrsiem.wazuh.info/pre-release/${PLUGIN_MAJOR_VERSION}.x`
    : `https://packages.wazuh.com/production/${PLUGIN_MAJOR_VERSION}.x`;

/**
 * GPG key that signs the packages of the repository above.
 * Evaluated lazily so the value from injectedMetadata is available.
 */
const getGpgKeyUrl = () =>
  isWazuhPreRelease()
    ? 'https://packages-staging.xdrsiem.wazuh.info/key/GPG-KEY-WAZUH'
    : 'https://packages.wazuh.com/key/GPG-KEY-WAZUH';

/**
 * APT repository and suite that list the DEB packages above, for the signature check.
 * Evaluated lazily so the value from injectedMetadata is available.
 */
const getAptSource = () =>
  `${getPackagesBaseUrl()}/apt ${isWazuhPreRelease() ? 'unstable' : 'stable'}`;

///////////////////////////////////////////////////////////////////
/// Operating system commands definitions
///////////////////////////////////////////////////////////////////

const linuxDefinition: IOSDefinition<ILinuxOSTypes, tOptionalParameters> = {
  name: 'LINUX',
  options: [
    {
      architecture: 'DEB amd64',
      packageName: props =>
        `wazuh-agent_${
          props.wazuhVersion
        }${getPackageBuildQualifier()}_amd64.deb`,
      urlPackage: props =>
        `${getPackagesBaseUrl()}/apt/pool/main/w/wazuh-agent/${
          props.packageName
        }`,
      installCommand: props =>
        getDEBAMD64InstallCommand({
          ...props,
          gpgKeyUrl: getGpgKeyUrl(),
          aptSource: getAptSource(),
        }),
      localInstallCommand: props => getDEBLocalInstallCommand(props),
      startCommand: props => getLinuxStartCommand(props),
    },
    {
      architecture: 'RPM amd64',
      packageName: props =>
        `wazuh-agent-${
          props.wazuhVersion
        }${getPackageBuildQualifier()}.x86_64.rpm`,
      urlPackage: props => `${getPackagesBaseUrl()}/yum/${props.packageName}`,
      installCommand: props =>
        getRPMAMD64InstallCommand({ ...props, gpgKeyUrl: getGpgKeyUrl() }),
      localInstallCommand: props => getRPMLocalInstallCommand(props),
      localPackageKeyUrl: getGpgKeyUrl,
      startCommand: props => getLinuxStartCommand(props),
    },
    {
      architecture: 'DEB aarch64',
      packageName: props =>
        `wazuh-agent_${
          props.wazuhVersion
        }${getPackageBuildQualifier()}_arm64.deb`,
      urlPackage: props =>
        `${getPackagesBaseUrl()}/apt/pool/main/w/wazuh-agent/${
          props.packageName
        }`,
      installCommand: props =>
        getDEBARM64InstallCommand({
          ...props,
          gpgKeyUrl: getGpgKeyUrl(),
          aptSource: getAptSource(),
        }),
      localInstallCommand: props => getDEBLocalInstallCommand(props),
      startCommand: props => getLinuxStartCommand(props),
    },
    {
      architecture: 'RPM aarch64',
      packageName: props =>
        `wazuh-agent-${
          props.wazuhVersion
        }${getPackageBuildQualifier()}.aarch64.rpm`,
      urlPackage: props => `${getPackagesBaseUrl()}/yum/${props.packageName}`,
      installCommand: props =>
        getRPMARM64InstallCommand({ ...props, gpgKeyUrl: getGpgKeyUrl() }),
      localInstallCommand: props => getRPMLocalInstallCommand(props),
      localPackageKeyUrl: getGpgKeyUrl,
      startCommand: props => getLinuxStartCommand(props),
    },
  ],
};

const windowsDefinition: IOSDefinition<IWindowsOSTypes, tOptionalParameters> = {
  name: 'WINDOWS',
  options: [
    {
      architecture: 'MSI (x86_64 Windows)',
      packageName: props =>
        `wazuh-agent-${props.wazuhVersion}${getPackageBuildQualifier()}.msi`,
      urlPackage: props =>
        `${getPackagesBaseUrl()}/windows/${props.packageName}`,
      installCommand: props => getWindowsInstallCommand(props),
      localInstallCommand: props => getWindowsLocalInstallCommand(props),
      startCommand: props => getWindowsStartCommand(props),
    },
  ],
};

const macDefinition: IOSDefinition<IMacOSTypes, tOptionalParameters> = {
  name: 'macOS',
  options: [
    {
      architecture: 'Intel',
      packageName: props =>
        `wazuh-agent-${
          props.wazuhVersion
        }${getPackageBuildQualifier()}.intel64.pkg`,
      urlPackage: props => `${getPackagesBaseUrl()}/macos/${props.packageName}`,
      installCommand: props => getMacOsInstallCommand(props),
      localInstallCommand: props => getMacOsLocalInstallCommand(props),
      startCommand: props => getMacosStartCommand(props),
    },
    {
      architecture: 'Apple silicon',
      packageName: props =>
        `wazuh-agent-${
          props.wazuhVersion
        }${getPackageBuildQualifier()}.arm64.pkg`,
      urlPackage: props => `${getPackagesBaseUrl()}/macos/${props.packageName}`,
      installCommand: props => getMacOsInstallCommand(props),
      localInstallCommand: props => getMacOsLocalInstallCommand(props),
      startCommand: props => getMacosStartCommand(props),
    },
  ],
};

export const osCommandsDefinitions = [
  linuxDefinition,
  windowsDefinition,
  macDefinition,
];

///////////////////////////////////////////////////////////////////
/// Optional parameters definitions
///////////////////////////////////////////////////////////////////

export const optionalParamsDefinitions: tOptionalParams<tOptionalParameters> = {
  /* The token the manager minted for this deployment. It already names the
  manager (`adr`) and pins its CA, so the installer takes the connection target
  and the trust anchor from it. It is the only way the 5.0 installer registers
  an agent, so the wizard shows no command without one.
  The token text is unpadded base64url, so the single quotes that wrap every
  other value here are enough on the three shells. */
  enrollmentToken: {
    property: 'WAZUH_ENROLLMENT_TOKEN',
    getParamCommand: props => {
      const { property, value } = props;
      return value ? `${property}='${value}'` : '';
    },
  },
  agentName: {
    property: 'WAZUH_AGENT_NAME',
    getParamCommand: (props, selectedOS) => {
      const { property, value } = props;
      return value !== '' ? `${property}='${value}'` : '';
    },
  },
  agentGroups: {
    property: 'WAZUH_AGENT_GROUP',
    getParamCommand: (props, selectedOS) => {
      const { property, value } = props;
      let parsedValue = value;
      if (Array.isArray(value)) {
        parsedValue = value.length > 0 ? value.join(',') : '';
      }
      return parsedValue ? `${property}='${parsedValue}'` : '';
    },
  },
  /* An unset `<verification_mode>` resolves to `full` against the CA the
  enrollment token delivers, so the enabled state emits nothing and only the
  opt-out is spelled out. The 5.0 installer sets no CA, so there is no CA
  variable here. */
  sslVerification: {
    property: 'WAZUH_SSL_VERIFICATION',
    getParamCommand: props => {
      const { property, value } = props;
      return value === false ? `${property}='none'` : '';
    },
  },
};
