/* eslint-disable camelcase -- payloads of the alerting and notifications APIs */
/**
 * Client of the routes that the alerting, notifications and Ruleset Management plugins already
 * expose. This app adds no route: it only calls theirs, as the signed-in user.
 */
import { getHttp } from '../../../kibana-services';
import { WAZUH_ACTIVE_RESPONSES_PATTERN } from '../../../../common/constants';
import { SECURITY_ANALYTICS_ROUTES } from '../../common/welcome/home-overview/services/security-analytics.service';
import {
  ACTIVE_RESPONSE_MONITOR_TYPE,
  FIELD_AGENT_ID,
  FIELD_RULE_ID,
  FIELD_RULE_TITLE,
  FIELD_SEVERITY,
  FINDINGS_CATEGORIES,
  FINDINGS_STREAM_PREFIX,
  PREVIEW_WINDOW_DAYS,
  RUNS_WINDOW,
} from '../constants';
import type {
  ActiveResponse,
  Automation,
  AutomationForm,
  AutomationsData,
  Monitor,
  ResponseConfig,
  ResponseRuns,
  RuleOption,
} from '../types';
import {
  buildMonitor,
  buildResponseConfig,
  getOtherUsers,
  toAutomation,
  toWritableMonitor,
} from '../utils/automation';
import { cleanRuleTitle } from '../utils/labels';

const MONITORS_ROUTE = '/api/alerting/monitors';
const SEARCH_ROUTE = '/api/alerting/_search';
const INDICES_ROUTE = '/api/alerting/_indices';
const NOTIFICATIONS_ROUTE = '/api/notifications';
const MAX_ITEMS = 1000;

/** Reply of the alerting routes: they answer 200 on failures, with the reason in `resp`. */
interface AlertingReply<T> {
  ok: boolean;
  resp?: T | string;
}

interface SearchReply<Source = unknown> {
  hits: {
    total: { value: number };
    hits: { _id: string; _source: Source }[];
  };
  aggregations?: Record<string, unknown>;
}

interface Bucket {
  key: string | number;
  key_as_string?: string;
  doc_count: number;
}

interface FindingSource {
  '@timestamp': string;
  wazuh?: {
    rule?: { title?: string; level?: string };
    agent?: { name?: string };
  };
}

interface RuleSource {
  document?: {
    id?: string;
    metadata?: { title?: string };
    level?: string;
    logsource?: { product?: string };
  };
}

const getBuckets = <T extends Bucket = Bucket>(
  reply: SearchReply,
  name: string,
): T[] =>
  (reply.aggregations?.[name] as { buckets?: T[] } | undefined)?.buckets ?? [];

const getDocCount = (reply: SearchReply, name: string): number =>
  (reply.aggregations?.[name] as { doc_count?: number } | undefined)
    ?.doc_count ?? 0;

/** Readable reason of a failed request, from any of the routes. */
export const getRequestErrorMessage = (error: unknown): string => {
  const failure = error as { body?: { message?: string }; message?: string };
  return failure?.body?.message || failure?.message || String(error);
};

const unwrapReply = <T>(reply: AlertingReply<T>): T => {
  if (!reply.ok) {
    throw new Error(
      typeof reply.resp === 'string' ? reply.resp : 'Unknown error',
    );
  }
  return reply.resp as T;
};

const post = async <T>(route: string, body: unknown): Promise<T> =>
  unwrapReply(
    (await getHttp().post(route, {
      body: JSON.stringify(body),
    })) as AlertingReply<T>,
  );

const search = <Source = unknown>(
  indices: string[],
  query: Record<string, unknown>,
) =>
  post<SearchReply<Source>>(SEARCH_ROUTE, {
    index: indices.join(','),
    query,
    size: query.size ?? 0,
  });

/** Findings data streams that exist, or every known one when they cannot be listed. */
export const fetchCategories = async (): Promise<string[]> => {
  try {
    const indices = await post<{ index: string }[]>(INDICES_ROUTE, {
      index: `${FINDINGS_STREAM_PREFIX}*`,
    });
    const existing = FINDINGS_CATEGORIES.filter(category =>
      indices.some(
        ({ index }) =>
          index === category || index.startsWith(`.ds-${category}-0`),
      ),
    );
    return existing.length ? existing : FINDINGS_CATEGORIES;
  } catch {
    return FINDINGS_CATEGORIES;
  }
};

const fetchMonitors = async (): Promise<{ id: string; monitor: Monitor }[]> => {
  const reply = await post<SearchReply<Monitor>>(`${MONITORS_ROUTE}/_search`, {
    query: {
      size: MAX_ITEMS,
      query: {
        term: { 'monitor.monitor_type': ACTIVE_RESPONSE_MONITOR_TYPE },
      },
    },
  });
  return reply.hits.hits.map(({ _id, _source }) => ({
    id: _id,
    monitor: _source,
  }));
};

const fetchResponses = async (): Promise<ActiveResponse[]> => {
  const reply = (await getHttp().get(`${NOTIFICATIONS_ROUTE}/get_configs`, {
    query: {
      from_index: 0,
      max_items: MAX_ITEMS,
      config_type: 'active_response',
      sort_field: 'name',
      sort_order: 'asc',
    },
  })) as { config_list: { config_id: string; config: ResponseConfig }[] };
  return reply.config_list.map(({ config_id, config }) => ({
    id: config_id,
    config,
  }));
};

/** Executions by response name, the only key that their records hold. */
const fetchRuns = async (): Promise<Record<string, ResponseRuns>> => {
  try {
    const reply = await search([WAZUH_ACTIVE_RESPONSES_PATTERN], {
      size: 0,
      query: { range: { '@timestamp': { gte: RUNS_WINDOW } } },
      aggs: {
        names: {
          terms: { field: 'wazuh.active_response.name', size: MAX_ITEMS },
          aggs: { last: { max: { field: '@timestamp' } } },
        },
      },
    });
    return Object.fromEntries(
      getBuckets<Bucket & { last: { value_as_string: string } }>(
        reply,
        'names',
      ).map(bucket => [
        bucket.key,
        { count: bucket.doc_count, lastRun: bucket.last.value_as_string },
      ]),
    );
  } catch {
    // The list is still useful without them, for example for a user who cannot read the index.
    return {};
  }
};

export const fetchAutomations = async (
  availableCategories: string[],
): Promise<AutomationsData> => {
  const [monitors, responses, runs] = await Promise.all([
    fetchMonitors(),
    fetchResponses(),
    fetchRuns(),
  ]);
  return {
    responses,
    automations: monitors
      .map(({ id, monitor }) =>
        toAutomation(id, monitor, responses, runs, availableCategories),
      )
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
};

/** Rules of the ruleset, by id. Empty when Ruleset Management is not available. */
const fetchRulesetRules = async (): Promise<RuleOption[]> => {
  const reply = (await getHttp().post(SECURITY_ANALYTICS_ROUTES.rulesSearch, {
    query: { prePackaged: true },
    body: JSON.stringify({
      size: 10000,
      _source: [
        'document.id',
        'document.metadata.title',
        'document.level',
        'document.logsource.product',
      ],
      query: { match_all: {} },
    }),
  })) as { ok: boolean; response?: SearchReply<RuleSource> };
  return (reply.response?.hits.hits ?? []).map(({ _id, _source }) => ({
    id: _source.document?.id ?? _id,
    title: cleanRuleTitle(_source.document?.metadata?.title ?? _id),
    level: _source.document?.level,
    source: _source.document?.logsource?.product,
  }));
};

/** Rules that raised findings lately. They include the custom rules, with the id they really use. */
const fetchRulesInFindings = async (
  categories: string[],
): Promise<RuleOption[]> => {
  const reply = await search(categories, {
    size: 0,
    aggs: {
      rules: {
        terms: { field: FIELD_RULE_ID, size: 500 },
        aggs: {
          sample: {
            top_hits: {
              size: 1,
              _source: [FIELD_RULE_TITLE, FIELD_SEVERITY],
            },
          },
        },
      },
    },
  });
  return getBuckets<
    Bucket & { sample: { hits: SearchReply<FindingSource>['hits'] } }
  >(reply, 'rules').map(bucket => {
    const rule = bucket.sample.hits.hits[0]?._source?.wazuh?.rule ?? {};
    return {
      id: String(bucket.key),
      title: rule.title ?? String(bucket.key),
      level: rule.level,
    };
  });
};

export const fetchRules = async (
  categories: string[],
): Promise<RuleOption[]> => {
  const [ruleset, found] = await Promise.allSettled([
    fetchRulesetRules(),
    fetchRulesInFindings(categories),
  ]);
  const rules = new Map<string, RuleOption>();
  // The ruleset wins: its titles do not depend on the event of one finding.
  for (const result of [found, ruleset]) {
    if (result.status === 'fulfilled') {
      result.value.forEach(rule => rules.set(rule.id, rule));
    }
  }
  return [...rules.values()].sort((a, b) => a.title.localeCompare(b.title));
};

/** Most frequent values of a field in the findings, to suggest them. */
export const fetchFieldValues = async (
  field: string,
  categories: string[],
): Promise<string[]> => {
  const reply = await search(categories, {
    size: 0,
    aggs: { values: { terms: { field, size: 100 } } },
  });
  return getBuckets(reply, 'values').map(bucket =>
    String(bucket.key_as_string ?? bucket.key),
  );
};

export interface MatchPreview {
  total: number;
  agents: number;
  /** Findings without an agent: a response that runs locally cannot reach one. */
  withoutAgent: number;
  /** Findings without the field the executable acts on. */
  withoutRequiredField: number;
  latest: { id: string; timestamp: string; title: string; agent: string }[];
}

/** What the conditions would have matched, with the same query that the monitor will use. */
export const fetchMatchPreview = async (
  query: string,
  categories: string[],
  requiredField?: string,
): Promise<MatchPreview> => {
  const reply = await search<FindingSource>(categories, {
    size: 3,
    track_total_hits: true,
    _source: ['@timestamp', FIELD_RULE_TITLE, 'wazuh.agent.name'],
    sort: [{ '@timestamp': { order: 'desc' } }],
    query: {
      bool: {
        filter: [
          { query_string: { query } },
          { range: { '@timestamp': { gte: `now-${PREVIEW_WINDOW_DAYS}d` } } },
        ],
      },
    },
    aggs: {
      agents: { cardinality: { field: FIELD_AGENT_ID } },
      withoutAgent: { missing: { field: FIELD_AGENT_ID } },
      ...(requiredField
        ? { withoutRequiredField: { missing: { field: requiredField } } }
        : {}),
    },
  });
  return {
    total: reply.hits.total.value,
    agents:
      (reply.aggregations?.agents as { value: number } | undefined)?.value ?? 0,
    withoutAgent: getDocCount(reply, 'withoutAgent'),
    withoutRequiredField: getDocCount(reply, 'withoutRequiredField'),
    latest: reply.hits.hits.map(({ _id, _source }) => ({
      id: _id,
      timestamp: _source['@timestamp'],
      title: _source.wazuh?.rule?.title ?? '',
      agent: _source.wazuh?.agent?.name ?? '',
    })),
  };
};

const createResponse = async (config: ResponseConfig): Promise<string> => {
  const reply = (await getHttp().post(`${NOTIFICATIONS_ROUTE}/create_config`, {
    body: JSON.stringify({ config }),
  })) as { config_id: string };
  return reply.config_id;
};

const updateResponse = (id: string, config: ResponseConfig) =>
  getHttp().put(
    `${NOTIFICATIONS_ROUTE}/update_config/${encodeURIComponent(id)}`,
    { body: JSON.stringify({ config }) },
  );

const deleteResponses = (ids: string[]) =>
  getHttp().delete(`${NOTIFICATIONS_ROUTE}/delete_configs`, {
    query: { config_id_list: ids },
  });

export const unmuteResponse = (id: string, config: ResponseConfig) =>
  updateResponse(id, { ...config, is_enabled: true });

const BUSY_MESSAGE = 'Too many concurrent monitor creation requests';
const BUSY_RETRIES = 3;
const BUSY_DELAY_MS = 1000;

/** The indexer creates one monitor at a time and asks to retry while it is busy. */
const createMonitor = async (
  monitor: Monitor,
  retries = BUSY_RETRIES,
): Promise<void> => {
  try {
    await post(MONITORS_ROUTE, monitor);
  } catch (error) {
    if (!retries || !getRequestErrorMessage(error).includes(BUSY_MESSAGE)) {
      throw error;
    }
    await new Promise(resolve => setTimeout(resolve, BUSY_DELAY_MS));
    await createMonitor(monitor, retries - 1);
  }
};

const monitorRoute = (id: string) =>
  `${MONITORS_ROUTE}/${encodeURIComponent(id)}`;

const updateMonitor = async (id: string, monitor: Monitor): Promise<void> => {
  unwrapReply(
    (await getHttp().put(monitorRoute(id), {
      body: JSON.stringify(monitor),
    })) as AlertingReply<unknown>,
  );
};

const fetchMonitor = async (id: string): Promise<Monitor> =>
  unwrapReply(
    (await getHttp().get(monitorRoute(id))) as AlertingReply<Monitor>,
  );

/** Thrown when undoing the first half of a failed save fails too, so something was left behind. */
export class RollbackError extends Error {
  constructor(
    public readonly reason: string,
    public readonly responseName: string,
  ) {
    super(reason);
    this.name = 'RollbackError';
  }
}

const rollBack = async (
  undo: () => Promise<unknown>,
  error: unknown,
  responseName: string,
): Promise<never> => {
  try {
    await undo();
  } catch {
    throw new RollbackError(getRequestErrorMessage(error), responseName);
  }
  throw error;
};

/**
 * Creates or updates the response and the monitor together. When the monitor fails, the response
 * goes back to how it was, so a failed save leaves nothing half done.
 */
export const saveAutomation = async (
  form: AutomationForm,
  availableCategories: string[],
  current?: Automation,
): Promise<void> => {
  // Read again: it may have changed in Alerting since the list was loaded.
  const monitor = current ? await fetchMonitor(current.id) : undefined;
  const saveMonitor = (responseId: string) => {
    const next = buildMonitor(form, responseId, availableCategories, monitor);
    return current ? updateMonitor(current.id, next) : createMonitor(next);
  };

  if (form.responseSource === 'existing') {
    await saveMonitor(form.existingResponseId);
    return;
  }

  const linked = current?.responses[0];
  if (linked?.config) {
    const { id, config } = linked;
    // Both were created with the same name, so they are renamed together.
    const name = config.name === current?.name ? form.name.trim() : config.name;
    await updateResponse(id, buildResponseConfig(form, { ...config, name }));
    await saveMonitor(id).catch(error =>
      rollBack(() => updateResponse(id, config), error, config.name),
    );
    return;
  }

  const config = buildResponseConfig(form);
  const id = await createResponse(config);
  await saveMonitor(id).catch(error =>
    rollBack(() => deleteResponses([id]), error, config.name),
  );
};

export const setAutomationEnabled = async (
  id: string,
  enabled: boolean,
): Promise<void> =>
  updateMonitor(id, {
    ...toWritableMonitor(await fetchMonitor(id)),
    enabled,
  });

/** Responses that only this automation runs, which can be deleted with it. */
export const getOwnResponses = (
  automation: Automation,
  automations: Automation[],
) =>
  automation.responses.filter(
    ({ id, config }) =>
      config && getOtherUsers(id, automations, automation.id).length === 0,
  );

/** The monitor goes first: a monitor without its response is a broken automation. */
export const deleteAutomation = async (
  id: string,
  responseIds: string[],
): Promise<void> => {
  unwrapReply(
    (await getHttp().delete(monitorRoute(id), {
      // Required by the route, which does not use it.
      query: { version: 1 },
    })) as AlertingReply<unknown>,
  );
  if (responseIds.length) {
    await deleteResponses(responseIds);
  }
};
