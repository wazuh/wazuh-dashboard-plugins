/////////////////////////////////////////////////////////
/// Domain
/////////////////////////////////////////////////////////
export interface IOperationSystem {
  name: string;
  architecture: string;
}

/* Holds both the raw form values on the way in and the rendered `PROP='value'`
tokens on the way out. Booleans are allowed because a parameter can be driven by
a switch, whose off state is what produces a token. */
export type IOptionalParameters<Params extends string> = {
  [key in Params]: string | boolean;
};

///////////////////////////////////////////////////////////////////
/// Operating system commands definitions
///////////////////////////////////////////////////////////////////

export interface IOSDefinition<
  OS extends IOperationSystem,
  Params extends string,
> {
  name: OS['name'];
  options: IOSCommandsDefinition<OS, Params>[];
}

interface IOptionalParamsWithValues<Params extends string> {
  optionals?: IOptionalParameters<Params>;
}

export type tOSEntryProps<Param extends string> = IOSProps &
  IOptionalParamsWithValues<Param>;
export type tUrlPackageProps<Param extends string> = tOSEntryProps<Param> & {
  packageName: string;
};
export type tOSEntryInstallCommand<Param extends string> =
  tOSEntryProps<Param> & { urlPackage: string; packageName: string };
/* Installs a package the operator already copied to the endpoint, so it has no
URL: the endpoint may have no Internet access. */
export type tOSEntryLocalInstallCommand<Param extends string> =
  tOSEntryProps<Param> & { packageName: string };

export interface IOSCommandsDefinition<
  OS extends IOperationSystem,
  Param extends string,
> {
  architecture: OS['architecture'];
  urlPackage: (props: tUrlPackageProps<Param>) => string;
  packageName: (props: tOSEntryProps<Param>) => string;
  installCommand: (props: tOSEntryInstallCommand<Param>) => string;
  localInstallCommand?: (props: tOSEntryLocalInstallCommand<Param>) => string;
  /* Key the local install command imports from a file copied with the package. */
  localPackageKeyUrl?: () => string;
  startCommand: (props: tOSEntryProps<Param>) => string;
}

export interface IOSProps extends IOperationSystem {
  wazuhVersion: string;
}

///////////////////////////////////////////////////////////////////
//// Commands optional parameters
///////////////////////////////////////////////////////////////////
interface IOptionalParamProps {
  property: string;
  value: string;
}

export type tOptionalParamsCommandProps<T extends string> =
  IOptionalParamProps & {
    name: T;
  };
export interface IOptionsParamConfig<T extends string> {
  property: string;
  getParamCommand: (
    props: tOptionalParamsCommandProps<T>,
    selectedOS?: IOperationSystem,
  ) => string;
}

export type tOptionalParams<T extends string> = {
  [key in T]: IOptionsParamConfig<T>;
};

export interface IOptionalParamInput<T extends string> {
  value: any;
  name: T;
}
export interface IOptionalParametersManager<T extends string> {
  getOptionalParam(props: IOptionalParamInput<T>): string;
  getAllOptionalParams(
    paramsValues: IOptionalParameters<T>,
    selectedOs?: IOperationSystem,
  ): object;
}

///////////////////////////////////////////////////////////////////
/// Command creator class
///////////////////////////////////////////////////////////////////

export type IOSInputs<T extends string> = IOperationSystem &
  IOptionalParameters<T>;
export interface ICommandGenerator<
  OS extends IOperationSystem,
  Params extends string,
> extends ICommandGeneratorMethods<Params> {
  osDefinitions: IOSDefinition<OS, Params>[];
  wazuhVersion: string;
}

export interface ICommandGeneratorMethods<T extends string> {
  selectOS(params: IOperationSystem): void;
  addOptionalParams(
    props: IOptionalParameters<T>,
    osSelected?: IOperationSystem,
  ): void;
  getInstallCommand(): string;
  getLocalInstallCommand(): string;
  getStartCommand(): string;
  getUrlPackage(): string;
  getAllCommands(): ICommandsResponse<T>;
}
export interface ICommandsResponse<T extends string> {
  wazuhVersion: string;
  os: string;
  architecture: string;
  url_package: string;
  install_command: string;
  start_command: string;
  optionals: IOptionalParameters<T> | object;
}
