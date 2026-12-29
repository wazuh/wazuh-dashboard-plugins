import { getOsReleaseVersion, getPackageUrl } from './package-url';

const ubuntu = {
  osPlatform: 'ubuntu',
  osVersion: '24.04.4 LTS (Noble Numbat)',
};

describe('getOsReleaseVersion', () => {
  it.each([
    ['ubuntu', '24.04.4 LTS (Noble Numbat)', '24.04'],
    ['debian', '12.5 (bookworm)', '12'],
    ['centos', '8.5.2111', '8.5.2111'],
    ['arch', 'rolling', undefined],
    [undefined, undefined, undefined],
  ])('%s %s → %s', (platform, version, expected) => {
    expect(getOsReleaseVersion(platform, version)).toBe(expected);
  });
});

describe('getPackageUrl', () => {
  it.each([
    [
      'a DEB',
      {
        ...ubuntu,
        type: 'deb',
        name: 'apt',
        version: '2.8.3',
        architecture: 'amd64',
      },
      'pkg:deb/ubuntu/apt@2.8.3?arch=amd64&distro=ubuntu-24.04',
    ],
    [
      'the source package of a DEB, with its version',
      {
        type: 'deb',
        name: 'libssl3t64',
        version: '3.0.13',
        source: 'openssl (3.0.13-1)',
      },
      'pkg:deb/libssl3t64@3.0.13?upstream=openssl%403.0.13-1',
    ],
    [
      'the source package of a DEB, without version',
      { type: 'deb', name: 'libc6', version: '2.39', source: 'glibc' },
      'pkg:deb/libc6@2.39?upstream=glibc',
    ],
    [
      'the epoch of an RPM as a qualifier',
      {
        type: 'rpm',
        name: 'dbus',
        version: '1:1.12.8-14.el8',
        architecture: 'x86_64',
        osPlatform: 'rhel',
        osVersion: '8.5',
      },
      'pkg:rpm/redhat/dbus@1.12.8-14.el8?arch=x86_64&distro=rhel-8.5&epoch=1',
    ],
    [
      'the scope of an npm package as its namespace',
      { type: 'npm', name: '@angular/core', version: '17.0.1' },
      'pkg:npm/%40angular/core@17.0.1',
    ],
    [
      'the normalized name of a Python package',
      { type: 'pypi', name: 'Typing_Extensions', version: '4.9.0' },
      'pkg:pypi/typing-extensions@4.9.0',
    ],
  ])('writes %s', (_, input, expected) => {
    expect(getPackageUrl(input)).toBe(expected);
  });

  it.each(['win', 'pkg', 'macports', 'snap', undefined])(
    'gives no purl to the type %s',
    type => {
      expect(getPackageUrl({ type, name: 'Firefox', version: '1' })).toBe(
        undefined,
      );
    },
  );
});
