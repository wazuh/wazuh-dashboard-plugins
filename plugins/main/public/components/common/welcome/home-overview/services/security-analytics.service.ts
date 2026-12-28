/* eslint-disable camelcase */
import { getHttp } from '../../../../../kibana-services';
import { ErrorDataSourceNotFound } from '../../../../../utils/errors';

/**
 * Count client for the Ruleset Management Rules/Decoders/Integrations/Detectors
 * `_search` routes. Each replies via `core.http` with an
 * `{ ok, response, error }` response.
 */

const SECURITY_ANALYTICS_BASE = '../_plugins/_security_analytics';

export const SECURITY_ANALYTICS_ROUTES = {
  rulesSearch: `${SECURITY_ANALYTICS_BASE}/rules/_search`,
  decodersSearch: `${SECURITY_ANALYTICS_BASE}/decoders/_search`,
  integrationsSearch: `${SECURITY_ANALYTICS_BASE}/integrations/_search`,
  detectorsSearch: `${SECURITY_ANALYTICS_BASE}/detectors/_search`,
  kvdbsSearch: `${SECURITY_ANALYTICS_BASE}/kvdbs/_search`,
  filtersSearch: `${SECURITY_ANALYTICS_BASE}/filters/_search`,
  policiesSearch: `${SECURITY_ANALYTICS_BASE}/policies/_search`,
};

/**
 * Content documents live in a `space.name` (`standard` = pre-packaged, `custom`
 * = user-defined) and carry a `document.enabled` flag. Counts sum both spaces
 * and include only enabled entities; rules, decoders and KVDBs also need an
 * enabled integration that lists them.
 */
const CONTENT_SPACES = ['standard', 'custom'];
const ENABLED_ONLY = { term: { 'document.enabled': true } };
const SPACES_AND_ENABLED = {
  bool: { filter: [{ terms: { 'space.name': CONTENT_SPACES } }, ENABLED_ONLY] },
};

interface SecurityAnalyticsResponse<T> {
  ok?: boolean;
  error?: string;
  response?: T;
}

function isUnhandledUri(errorMessage: string | undefined): boolean {
  return (
    typeof errorMessage === 'string' &&
    errorMessage.includes('no handler found for uri')
  );
}

function throwIfCapabilityAbsent(error: string | undefined): never {
  if (isUnhandledUri(error)) {
    throw new ErrorDataSourceNotFound(
      error ?? 'Ruleset Management endpoint not found',
    );
  }
  throw new Error(error ?? 'Ruleset Management returned an error');
}

interface SecurityAnalyticsSearchRequest {
  route: string;
  body?: Record<string, unknown>;
  query?: Record<string, unknown>;
}

/**
 * POSTs a `_search` to one of the SA routes and reads the total. Decoders
 * report the count as `response.total`; the others as `hits.total`.
 */
export async function fetchSecurityAnalyticsSearchCount({
  route,
  body,
  query,
}: SecurityAnalyticsSearchRequest): Promise<number> {
  type SearchResponse = {
    hits?: { total?: number | { value?: number } };
    total?: number;
  };
  let envelope: SecurityAnalyticsResponse<SearchResponse>;
  try {
    envelope = (await getHttp().post(route, {
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      ...(query ? { query } : {}),
    })) as SecurityAnalyticsResponse<SearchResponse>;
  } catch (error) {
    throw error;
  }
  if (!envelope?.ok) {
    throwIfCapabilityAbsent(envelope?.error);
  }
  const hitsTotal = envelope.response?.hits?.total;
  return (
    (typeof hitsTotal === 'number' ? hitsTotal : hitsTotal?.value) ??
    envelope.response?.total ??
    0
  );
}

/** Ids of the content listed by the enabled integrations of both spaces. */
interface IntegrationChildren {
  decoders: string[];
  rules: string[];
  kvdbs: string[];
}

type ChildType = keyof IntegrationChildren;

const CHILD_TYPES: ChildType[] = ['decoders', 'rules', 'kvdbs'];

// Above any integration limit the content manager allows.
const MAX_INTEGRATIONS = 10000;

async function fetchEnabledIntegrationChildren(): Promise<IntegrationChildren> {
  type IntegrationHit = {
    _source?: { document?: Partial<Record<ChildType, string[]>> };
  };
  const envelope = (await getHttp().post(
    SECURITY_ANALYTICS_ROUTES.integrationsSearch,
    {
      body: JSON.stringify({
        size: MAX_INTEGRATIONS,
        _source: CHILD_TYPES.map(type => `document.${type}`),
        query: SPACES_AND_ENABLED,
      }),
    },
  )) as SecurityAnalyticsResponse<{ hits?: { hits?: IntegrationHit[] } }>;
  if (!envelope?.ok) {
    throwIfCapabilityAbsent(envelope?.error);
  }
  const hits = envelope.response?.hits?.hits ?? [];
  const children = {} as IntegrationChildren;
  for (const type of CHILD_TYPES) {
    children[type] = [
      ...new Set(hits.flatMap(hit => hit._source?.document?.[type] ?? [])),
    ];
  }
  return children;
}

let pendingChildren: Promise<IntegrationChildren> | null = null;

/** Shares one integrations request between the counts that load together. */
function getEnabledIntegrationChildren(): Promise<IntegrationChildren> {
  if (!pendingChildren) {
    pendingChildren = fetchEnabledIntegrationChildren().finally(() => {
      pendingChildren = null;
    });
  }
  return pendingChildren;
}

/** Narrows a query to the given content ids. */
function withIds(query: Record<string, unknown>, ids: string[]) {
  return { bool: { filter: [query, { terms: { 'document.id': ids } }] } };
}

/**
 * Enabled rules of enabled integrations: a disabled integration has no running
 * detector, so its rules never match.
 */
export async function fetchRulesCount(): Promise<number> {
  const { rules } = await getEnabledIntegrationChildren();
  if (!rules.length) {
    return 0;
  }
  const [standard, custom] = await Promise.all(
    [true, false].map(prePackaged =>
      fetchSecurityAnalyticsSearchCount({
        route: SECURITY_ANALYTICS_ROUTES.rulesSearch,
        body: { size: 0, query: withIds(ENABLED_ONLY, rules) },
        query: { prePackaged },
      }),
    ),
  );
  return standard + custom;
}

/**
 * Enabled decoders of enabled integrations: the engine skips a disabled
 * integration and everything it lists.
 */
export async function fetchDecodersCount(): Promise<number> {
  const { decoders } = await getEnabledIntegrationChildren();
  if (!decoders.length) {
    return 0;
  }
  return fetchSecurityAnalyticsSearchCount({
    route: SECURITY_ANALYTICS_ROUTES.decodersSearch,
    body: { size: 0, query: withIds(SPACES_AND_ENABLED, decoders) },
  });
}

export async function fetchIntegrationsCount(): Promise<number> {
  return fetchSecurityAnalyticsSearchCount({
    route: SECURITY_ANALYTICS_ROUTES.integrationsSearch,
    body: { size: 0, query: SPACES_AND_ENABLED },
  });
}

export interface IntegrationSummary {
  id: string;
  space: string;
  enabled: boolean;
}

/**
 * The integration with that title, `undefined` when there is none or its state is incomplete. An
 * integration can be in both spaces: the enabled one is returned first, as it is enough to process
 * the events, and then the one of the standard space.
 *
 * `titlePrefix` also reads the integrations whose title starts like that. When one of them is
 * enabled and the one with the title is not, that one is returned: the module shows its findings.
 */
export async function fetchIntegrationByTitle(
  title: string,
  titlePrefix?: string,
): Promise<IntegrationSummary | undefined> {
  type IntegrationHit = {
    _source?: {
      document?: {
        id?: string;
        enabled?: boolean;
        metadata?: { title?: string };
      };
      space?: { name?: string };
    };
  };
  const envelope = (await getHttp().post(
    SECURITY_ANALYTICS_ROUTES.integrationsSearch,
    {
      body: JSON.stringify({
        size: MAX_INTEGRATIONS,
        _source: [
          'document.id',
          'document.enabled',
          'document.metadata.title',
          'space.name',
        ],
        query: {
          bool: {
            filter: [
              { terms: { 'space.name': CONTENT_SPACES } },
              titlePrefix
                ? { prefix: { 'document.metadata.title': titlePrefix } }
                : { term: { 'document.metadata.title': title } },
            ],
          },
        },
      }),
    },
  )) as SecurityAnalyticsResponse<{ hits?: { hits?: IntegrationHit[] } }>;
  if (!envelope?.ok) {
    throwIfCapabilityAbsent(envelope?.error);
  }
  const found = (envelope.response?.hits?.hits ?? []).flatMap(({ _source }) => {
    const id = _source?.document?.id;
    const space = _source?.space?.name;
    const enabled = _source?.document?.enabled;
    return id && space && typeof enabled === 'boolean'
      ? [
          {
            hasTitle: _source?.document?.metadata?.title === title,
            summary: { id, space, enabled },
          },
        ]
      : [];
  });
  const integrations = found.flatMap(({ hasTitle, summary }) =>
    hasTitle ? [summary] : [],
  );
  return (
    integrations.find(({ enabled }) => enabled) ??
    found.find(({ summary }) => summary.enabled)?.summary ??
    integrations.find(({ space }) => space === 'standard') ??
    integrations[0]
  );
}

export async function fetchDetectorsCount(): Promise<number> {
  return fetchSecurityAnalyticsSearchCount({
    route: SECURITY_ANALYTICS_ROUTES.detectorsSearch,
    body: { size: 0, query: { match_all: {} } },
  });
}

/** Enabled KVDBs of enabled integrations, for the same reason as decoders. */
export async function fetchKvdbsCount(): Promise<number> {
  const { kvdbs } = await getEnabledIntegrationChildren();
  if (!kvdbs.length) {
    return 0;
  }
  return fetchSecurityAnalyticsSearchCount({
    route: SECURITY_ANALYTICS_ROUTES.kvdbsSearch,
    body: { size: 0, query: withIds(SPACES_AND_ENABLED, kvdbs) },
  });
}

export async function fetchFiltersCount(): Promise<number> {
  return fetchSecurityAnalyticsSearchCount({
    route: SECURITY_ANALYTICS_ROUTES.filtersSearch,
    body: { size: 0, query: SPACES_AND_ENABLED },
  });
}

/**
 * Whether the engine indexes the events no integration decoder recognizes. Only the standard
 * space counts: a custom space may lack the decoder that catches them.
 */
export async function isIndexUnclassifiedEventsOn(): Promise<boolean> {
  const policies = await fetchSecurityAnalyticsSearchCount({
    route: SECURITY_ANALYTICS_ROUTES.policiesSearch,
    body: {
      size: 0,
      query: {
        bool: {
          filter: [
            ENABLED_ONLY,
            { term: { 'document.index_unclassified_events': true } },
          ],
        },
      },
    },
    query: { space: 'standard' },
  });
  return policies > 0;
}
