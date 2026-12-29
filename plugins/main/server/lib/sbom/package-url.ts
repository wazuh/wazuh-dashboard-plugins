import { PackageURL } from 'packageurl-js';

export interface PackageUrlInput {
  type?: string;
  name?: string;
  version?: string;
  architecture?: string;
  source?: string;
  osPlatform?: string;
  osVersion?: string;
}

/** Platforms whose package URL namespace is not the platform id. */
const NAMESPACE_BY_PLATFORM: Record<string, string> = { rhel: 'redhat' };

/**
 * Release id as the distribution names it (`VERSION_ID` of os-release), from the
 * longer version of the inventory: `24.04.4 LTS (Noble Numbat)` → `24.04`.
 */
export const getOsReleaseVersion = (
  platform?: string,
  version?: string,
): string | undefined => {
  const release = version?.match(/^\d+(\.\d+)*/)?.[0];
  if (platform === 'ubuntu') {
    return release?.split('.').slice(0, 2).join('.');
  }
  if (platform === 'debian') {
    return release?.split('.')[0];
  }
  return release;
};

/**
 * Source package of a DEB, when it is not the package itself. Advisories name the
 * source, so scanners need it: `openssl (3.0.13-0ubuntu3)` → `openssl@3.0.13-0ubuntu3`.
 */
const getUpstream = (source?: string): string | undefined => {
  const [, name, version] = source?.match(/^(\S+)(?:\s+\((.+)\))?$/) ?? [];
  return name && version ? `${name}@${version}` : name;
};

const withoutUndefined = (qualifiers: Record<string, string | undefined>) =>
  Object.fromEntries(
    Object.entries(qualifiers).filter(([, value]) => value),
  ) as Record<string, string>;

/**
 * Package URL (purl), the identifier other tools match a component with. Only the
 * package types with a registered purl type get one: a made-up purl for the others
 * (Windows programs, macOS apps, snaps) would match nothing, or the wrong thing.
 */
export const getPackageUrl = ({
  type,
  name,
  version,
  architecture,
  source,
  osPlatform,
  osVersion,
}: PackageUrlInput): string | undefined => {
  if (!name) {
    return undefined;
  }

  const build = (
    namespace?: string,
    packageName = name,
    packageVersion = version,
    qualifiers: Record<string, string | undefined> = {},
  ) =>
    new PackageURL(
      type as string,
      namespace,
      packageName,
      packageVersion,
      withoutUndefined(qualifiers),
      undefined,
    ).toString();

  const release = getOsReleaseVersion(osPlatform, osVersion);
  const distro =
    osPlatform && (release ? `${osPlatform}-${release}` : osPlatform);
  const namespace =
    osPlatform && (NAMESPACE_BY_PLATFORM[osPlatform] ?? osPlatform);

  switch (type) {
    case 'deb':
      return build(namespace, name, version, {
        arch: architecture,
        distro,
        upstream: getUpstream(source),
      });
    case 'rpm': {
      // The inventory writes the epoch in the version; a purl, in a qualifier
      const [, epoch, versionRelease] = version?.match(/^(\d+):(.+)$/) ?? [];
      return build(namespace, name, versionRelease ?? version, {
        arch: architecture,
        distro,
        epoch,
      });
    }
    case 'npm': {
      const [, scope, scopedName] = name.match(/^(@[^/]+)\/(.+)$/) ?? [];
      return build(scope, scopedName ?? name);
    }
    case 'pypi':
      return build();
    default:
      return undefined;
  }
};
