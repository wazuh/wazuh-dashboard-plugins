import { randomUUID } from 'crypto';
import { Enums, Models, Serialize, Spec } from '@cyclonedx/cyclonedx-library';
import { PLUGIN_VERSION } from '../../../common/constants';
import type {
  SbomFormat,
  SbomSpecVersion,
} from '../../../common/sbom/constants';
import type { InventoryPackage } from './package-inventory';
import { getOsReleaseVersion, getPackageUrl } from './package-url';

const PROPERTY_PREFIX = 'wazuh';

/** Package types that are applications; the rest are listed as libraries. */
const APPLICATION_TYPES = ['win', 'pkg', 'macports', 'snap'];

// Control characters, lone surrogates and non-characters are not valid in XML
const INVALID_XML_CHARACTERS =
  // eslint-disable-next-line no-control-regex
  /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g;

/** The value, or undefined when the agent had none: it reports a blank. */
const clean = (value?: string | null): string | undefined =>
  value?.replace(INVALID_XML_CHARACTERS, '').trim() || undefined;

const toProperties = (values: Record<string, string | undefined>) =>
  new Models.PropertyRepository(
    Object.entries(values)
      .filter((entry): entry is [string, string] => Boolean(entry[1]))
      .map(
        ([name, value]) =>
          new Models.Property(`${PROPERTY_PREFIX}:${name}`, value),
      ),
  );

const toComponent = ({ id, source }: InventoryPackage): Models.Component => {
  const os = source.wazuh?.agent?.host?.os;
  const type = clean(source.package?.type);
  const name = clean(source.package?.name);
  const version = clean(source.package?.version);
  const architecture = clean(source.package?.architecture);
  const vendor = clean(source.package?.vendor);

  return new Models.Component(
    type && APPLICATION_TYPES.includes(type)
      ? Enums.ComponentType.Application
      : Enums.ComponentType.Library,
    name ?? '',
    {
      // The same package can be installed in several paths, so its purl is not unique
      bomRef: id,
      version,
      description: clean(source.package?.description),
      supplier: vendor
        ? new Models.OrganizationalEntity({ name: vendor })
        : undefined,
      purl: getPackageUrl({
        type,
        name,
        version,
        architecture,
        source: clean(source.package?.source),
        osPlatform: clean(os?.platform),
        osVersion: clean(os?.version),
      }),
      properties: toProperties({
        'package:type': type,
        'package:architecture': architecture,
        'package:path': clean(source.package?.path),
        'package:source': clean(source.package?.source),
      }),
    },
  );
};

/** The endpoint, described by the agent data that every package carries. */
const getEndpoint = (agentId: string, packages: InventoryPackage[]) => {
  const agent = packages[0].source.wazuh?.agent;
  const platform = clean(agent?.host?.os?.platform);
  const osVersion = clean(agent?.host?.os?.version);
  const osName = clean(agent?.host?.os?.name);

  return {
    device: new Models.Component(
      Enums.ComponentType.Device,
      clean(agent?.name) ?? agentId,
      {
        bomRef: `agent-${agentId}`,
        properties: toProperties({
          'agent:id': agentId,
          'agent:hostname': clean(agent?.host?.hostname),
          'agent:architecture': clean(agent?.host?.architecture),
          'cluster:name': clean(packages[0].source.wazuh?.cluster?.name),
        }),
      },
    ),
    // Scanners read the distribution from it: the id and release of os-release
    operatingSystem:
      platform || osName
        ? new Models.Component(
            Enums.ComponentType.OperatingSystem,
            (platform ?? osName) as string,
            {
              bomRef: `agent-${agentId}-os`,
              version: getOsReleaseVersion(platform, osVersion) ?? osVersion,
              description: clean([osName, osVersion].filter(Boolean).join(' ')),
            },
          )
        : undefined,
  };
};

/*
 * The library writes one entry per component in `dependencies`, and an entry with
 * no dependencies states that the component has none. The inventory does not know
 * them, so the graph is left out, which states exactly that.
 */
const withoutDependencyGraph = { normalize: () => undefined };

class JsonFactory extends Serialize.JSON.Normalize.Factory {
  makeForDependencyGraph() {
    return withoutDependencyGraph as unknown as ReturnType<
      Serialize.JSON.Normalize.Factory['makeForDependencyGraph']
    >;
  }
}

class XmlFactory extends Serialize.XML.Normalize.Factory {
  makeForDependencyGraph() {
    return withoutDependencyGraph as unknown as ReturnType<
      Serialize.XML.Normalize.Factory['makeForDependencyGraph']
    >;
  }
}

const SPECS: Record<SbomSpecVersion, typeof Spec.Spec1dot6> = {
  '1.4': Spec.Spec1dot4,
  '1.5': Spec.Spec1dot5,
  '1.6': Spec.Spec1dot6,
  '1.7': Spec.Spec1dot7,
};

export interface CycloneDxOptions {
  agentId: string;
  packages: InventoryPackage[];
  format: SbomFormat;
  specVersion: SbomSpecVersion;
}

/** CycloneDX document with the packages installed on one endpoint. */
export const buildCycloneDx = ({
  agentId,
  packages,
  format,
  specVersion,
}: CycloneDxOptions): string => {
  const { device, operatingSystem } = getEndpoint(agentId, packages);
  const bom = new Models.Bom({
    serialNumber: `urn:uuid:${randomUUID()}`,
    metadata: new Models.Metadata({
      timestamp: new Date(),
      lifecycles: new Models.LifecycleRepository([
        Enums.LifecyclePhase.Operations,
      ]),
      tools: new Models.Tools({
        tools: new Models.ToolRepository([
          new Models.Tool({
            vendor: 'Wazuh',
            name: 'wazuh-dashboard',
            version: PLUGIN_VERSION,
          }),
        ]),
      }),
      component: device,
    }),
    components: new Models.ComponentRepository([
      ...(operatingSystem ? [operatingSystem] : []),
      ...packages.map(toComponent),
    ]),
  });

  const spec = SPECS[specVersion];
  const serializer =
    format === 'xml'
      ? new Serialize.XmlSerializer(new XmlFactory(spec))
      : new Serialize.JsonSerializer(new JsonFactory(spec));
  return serializer.serialize(bom, { space: 2 });
};
