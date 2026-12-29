/* eslint-disable camelcase -- OpenSearch query DSL and responses */
import { WAZUH_IT_HYGIENE_PACKAGES_PATTERN } from '../../../common/constants';
import { SBOM_MAX_PACKAGES } from '../../../common/sbom/constants';
import { SbomError } from './sbom-error';

const PAGE_SIZE = 5000;
const KEEP_ALIVE = '1m';

/**
 * The agent identifies a package by these fields, so they give every package of
 * an agent its own position and `search_after` cannot skip any.
 */
const SORT_FIELDS = [
  'package.name',
  'package.version',
  'package.architecture',
  'package.type',
  'package.path',
];

export interface PackageDocument {
  package?: {
    architecture?: string;
    category?: string;
    description?: string;
    name?: string;
    path?: string;
    source?: string;
    type?: string;
    vendor?: string;
    version?: string;
  };
  wazuh?: {
    agent?: {
      id?: string;
      name?: string;
      host?: {
        architecture?: string;
        hostname?: string;
        os?: {
          name?: string;
          platform?: string;
          type?: string;
          version?: string;
        };
      };
    };
    cluster?: { name?: string };
  };
}

export interface InventoryPackage {
  id: string;
  source: PackageDocument;
}

interface SearchHit {
  _id: string;
  _source?: PackageDocument;
  sort?: unknown[];
}

/** The part of the OpenSearch client the inventory is read with. */
export interface InventoryClient {
  createPit(params: {
    index: string;
    keep_alive: string;
  }): Promise<{ body: { pit_id?: string } }>;
  deletePit(params: { body: { pit_id: string[] } }): Promise<unknown>;
  search(params: {
    allow_partial_search_results: boolean;
    body: Record<string, unknown>;
  }): Promise<{ body: unknown }>;
}

interface OpenSearchFailure {
  message?: string;
  meta?: { statusCode?: number; body?: { error?: { reason?: string } } };
}

const toSbomError = (error: unknown): SbomError => {
  if (error instanceof SbomError) {
    return error;
  }
  const { message, meta } = (error ?? {}) as OpenSearchFailure;
  const statusCode = meta?.statusCode ?? 500;
  return new SbomError(
    statusCode >= 400 ? statusCode : 500,
    meta?.body?.error?.reason ?? message ?? 'The inventory could not be read',
  );
};

const readPages = async (
  client: InventoryClient,
  pitId: string,
  filter: object[],
): Promise<InventoryPackage[]> => {
  const packages: InventoryPackage[] = [];
  let pit = pitId;
  let searchAfter: unknown[] | undefined;
  let total: number;

  do {
    // eslint-disable-next-line no-await-in-loop -- each page starts where the last one ended
    const { body } = await client.search({
      allow_partial_search_results: false,
      body: {
        pit: { id: pit, keep_alive: KEEP_ALIVE },
        size: PAGE_SIZE,
        track_total_hits: true,
        query: { bool: { filter } },
        sort: SORT_FIELDS.map(field => ({ [field]: 'asc' })),
        ...(searchAfter ? { search_after: searchAfter } : {}),
      },
    });
    const response = body as {
      pit_id?: string;
      hits: { total: { value: number }; hits: SearchHit[] };
    };
    const { hits } = response.hits;
    total = response.hits.total.value;
    if (total > SBOM_MAX_PACKAGES) {
      throw new SbomError(
        422,
        `The agent has ${total} packages, over the limit of ${SBOM_MAX_PACKAGES} for one SBOM`,
      );
    }
    if (hits.length === 0) {
      break;
    }
    packages.push(
      ...hits.map(({ _id, _source }) => ({ id: _id, source: _source ?? {} })),
    );
    searchAfter = hits[hits.length - 1].sort;
    pit = response.pit_id ?? pit;
  } while (packages.length < total);

  // A short SBOM looks like a complete one, so it must not leave the server
  if (packages.length !== total) {
    throw new SbomError(
      500,
      `Only ${packages.length} of the ${total} packages could be read`,
    );
  }
  return packages;
};

/**
 * Every package in the inventory of an agent. Pages through a point in time:
 * `from + size` stops at 10,000 documents.
 */
export const readAgentPackages = async (
  client: InventoryClient,
  agentId: string,
  cluster?: string,
): Promise<InventoryPackage[]> => {
  const filter: object[] = [{ term: { 'wazuh.agent.id': agentId } }];
  if (cluster) {
    filter.push({ term: { 'wazuh.cluster.name': cluster } });
  }

  let pitId: string | undefined;
  try {
    const { body } = await client.createPit({
      index: WAZUH_IT_HYGIENE_PACKAGES_PATTERN,
      keep_alive: KEEP_ALIVE,
    });
    pitId = body.pit_id as string;
    const packages = await readPages(client, pitId, filter);

    if (packages.length === 0) {
      throw new SbomError(404, `No packages found for the agent ${agentId}`);
    }

    // Two clusters can each have an agent with the same id
    const clusters = [
      ...new Set(packages.map(({ source }) => source.wazuh?.cluster?.name)),
    ];
    if (clusters.length > 1) {
      throw new SbomError(
        409,
        `The agent id ${agentId} exists in several clusters (${clusters.join(
          ', ',
        )}): choose one with the cluster parameter`,
      );
    }
    return packages;
  } catch (error) {
    throw toSbomError(error);
  } finally {
    if (pitId) {
      // It expires on its own, so a failure here must not hide the result
      await client.deletePit({ body: { pit_id: [pitId] } }).catch(() => {});
    }
  }
};
