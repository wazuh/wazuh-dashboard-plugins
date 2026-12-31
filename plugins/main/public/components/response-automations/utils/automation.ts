/* eslint-disable camelcase -- payloads of the alerting and notifications APIs */
/**
 * Conversion between the form and the two objects behind an automation: the active response (a
 * channel of the notifications plugin) and the monitor of the alerting plugin that runs it.
 */
import {
  ACTIVE_RESPONSE_MONITOR_TYPE,
  DEFAULT_TIMEOUT_SECONDS,
  FIELD_RULE_ID,
  FINDINGS_CATEGORIES,
  MAX_INTERVAL_SECONDS,
} from '../constants';
import type {
  ActiveResponse,
  Automation,
  AutomationForm,
  LinkedResponse,
  Monitor,
  MonitorAction,
  ResponseConfig,
  ResponseRuns,
} from '../types';
import {
  buildQuery,
  getMonitorInput,
  parseMonitorConditions,
} from './conditions';

const QUERY_NAME = 'conditions';
/** Alerting tells the actions that run a response from the notifications by this prefix. */
const RESPONSE_ACTION_PREFIX = 'activeResponse';

export const createEmptyForm = (): AutomationForm => ({
  name: '',
  description: '',
  enabled: true,
  match: 'all',
  conditions: [{ field: FIELD_RULE_ID, operator: 'is', values: [] }],
  categories: [],
  intervalSeconds: MAX_INTERVAL_SECONDS,
  responseSource: 'own',
  existingResponseId: '',
  executable: '',
  extraArguments: '',
  revert: false,
  timeoutSeconds: DEFAULT_TIMEOUT_SECONDS,
  location: 'local',
  agentId: '',
});

export const buildResponseConfig = (
  form: AutomationForm,
  current?: ResponseConfig,
): ResponseConfig => ({
  // A renamed response keeps its own name when it was not named after the automation.
  name: current?.name ?? form.name.trim(),
  description: form.description.trim(),
  config_type: 'active_response',
  is_enabled: current?.is_enabled ?? true,
  active_response: {
    executable: form.executable.trim(),
    type: form.revert ? 'stateful' : 'stateless',
    ...(form.revert ? { stateful_timeout: form.timeoutSeconds } : {}),
    location: form.location,
    ...(form.location === 'defined-agent'
      ? { agent_id: form.agentId.trim() }
      : {}),
    ...(form.extraArguments.trim() ? { extra_args: form.extraArguments } : {}),
  },
});

/** Response settings of the form, read from a response. */
export const readResponseSettings = (
  config: ResponseConfig,
): Pick<
  AutomationForm,
  | 'executable'
  | 'extraArguments'
  | 'revert'
  | 'timeoutSeconds'
  | 'location'
  | 'agentId'
  | 'description'
> => {
  const settings = config.active_response;
  return {
    description: config.description ?? '',
    executable: settings.executable,
    extraArguments: settings.extra_args ?? '',
    revert: settings.type === 'stateful',
    timeoutSeconds: settings.stateful_timeout ?? DEFAULT_TIMEOUT_SECONDS,
    location: settings.location,
    agentId: settings.agent_id ?? '',
  };
};

const toPeriod = (seconds: number) =>
  seconds === 60
    ? { interval: 1, unit: 'MINUTES' }
    : { interval: seconds, unit: 'SECONDS' };

const toSeconds = (monitor: Monitor): number | null => {
  const period = monitor.schedule?.period;
  if (period?.unit === 'SECONDS') {
    return period.interval;
  }
  return period?.unit === 'MINUTES' ? period.interval * 60 : null;
};

/** Fields that the read routes of Alerting add to the monitor and that are not part of it. */
const READ_ONLY_KEYS = [
  'id',
  'version',
  'item_type',
  'associated_workflows',
  'associatedCompositeMonitorCnt',
];

export const toWritableMonitor = (monitor: Monitor): Monitor =>
  Object.fromEntries(
    Object.entries(monitor).filter(([key]) => !READ_ONLY_KEYS.includes(key)),
  ) as Monitor;

/**
 * Monitor that runs a response when a finding matches the form. The parts the form does not edit
 * are kept from the current monitor.
 */
export const buildMonitor = (
  form: AutomationForm,
  responseId: string,
  availableCategories: string[],
  current?: Monitor,
): Monitor => {
  const name = form.name.trim();
  const period = toPeriod(form.intervalSeconds);
  const currentTrigger = current?.triggers?.[0]?.document_level_trigger;
  const currentAction = currentTrigger?.actions?.[0];
  const queries = [
    {
      name: QUERY_NAME,
      query: buildQuery(form.conditions, form.match),
      tags: [],
    },
  ];

  return {
    ...(current ? toWritableMonitor(current) : {}),
    name,
    type: 'monitor',
    monitor_type: ACTIVE_RESPONSE_MONITOR_TYPE,
    enabled: form.enabled,
    schedule: { period },
    inputs: [
      {
        doc_level_input: {
          description: form.description.trim(),
          indices: form.categories.length
            ? form.categories
            : availableCategories,
          queries,
        },
      },
    ],
    triggers: [
      {
        document_level_trigger: {
          ...(currentTrigger?.id ? { id: currentTrigger.id } : {}),
          name,
          severity: currentTrigger?.severity ?? '1',
          condition: {
            script: { lang: 'painless', source: `query[name=${QUERY_NAME}]` },
          },
          actions: [
            {
              // The indexer reads the finding from this message, once per alert.
              throttle_enabled: false,
              ...currentAction,
              id: currentAction?.id ?? `${RESPONSE_ACTION_PREFIX}${Date.now()}`,
              name,
              destination_id: responseId,
              subject_template: {
                lang: 'mustache',
                source: 'Alerting Active Response action',
              },
              message_template: {
                lang: 'mustache',
                source: '{{ctx.alerts.0.related_doc_ids}}',
              },
              action_execution_policy: {
                action_execution_scope: {
                  per_alert: { actionable_alerts: [] },
                },
              },
            },
          ],
        },
      },
    ],
    // Alerting opens the monitor in its query editor, as its visual editor has no "contains".
    ui_metadata: {
      // Alerting expects every setting of its schedule form, whatever the frequency.
      schedule: {
        frequency: 'interval',
        period,
        timezone: null,
        daily: 0,
        weekly: {
          mon: false,
          tue: false,
          wed: false,
          thur: false,
          fri: false,
          sat: false,
          sun: false,
        },
        monthly: { type: 'day', day: 1 },
        cronExpression: '0 */1 * * *',
      },
      monitor_type: ACTIVE_RESPONSE_MONITOR_TYPE,
      doc_level_input: { queries: [] },
      search: { searchType: 'query' },
    },
  };
};

const getActions = (monitor: Monitor): MonitorAction[] =>
  (monitor.triggers ?? []).flatMap(
    ({ document_level_trigger }) => document_level_trigger?.actions ?? [],
  );

const isResponseAction = ({ id, destination_id }: MonitorAction): boolean =>
  Boolean(destination_id) && Boolean(id?.startsWith(RESPONSE_ACTION_PREFIX));

export const getResponseIds = (monitor: Monitor): string[] => [
  ...new Set(
    getActions(monitor)
      .filter(isResponseAction)
      .map(({ destination_id }) => destination_id as string),
  ),
];

/** Every category selected is shown as "all", which is how the form saves it. */
const readCategories = (
  indices: string[],
  availableCategories: string[],
): string[] =>
  availableCategories.every(category => indices.includes(category))
    ? []
    : indices;

/** Reads the form from a monitor. Null when editing it here would lose part of the monitor. */
export const readForm = (
  monitor: Monitor,
  response: LinkedResponse | undefined,
  availableCategories: string[] = FINDINGS_CATEGORIES,
): AutomationForm | null => {
  const input = getMonitorInput(monitor);
  const actions = getActions(monitor);
  const intervalSeconds = toSeconds(monitor);
  if (
    !input?.queries ||
    intervalSeconds === null ||
    monitor.triggers?.length !== 1 ||
    actions.length !== 1 ||
    !isResponseAction(actions[0])
  ) {
    return null;
  }
  const parsed = parseMonitorConditions(
    input.queries,
    monitor.triggers[0].document_level_trigger?.condition?.script?.source ?? '',
  );
  if (!parsed) {
    return null;
  }
  return {
    ...createEmptyForm(),
    ...(response?.config ? readResponseSettings(response.config) : {}),
    ...parsed,
    name: monitor.name,
    enabled: monitor.enabled,
    intervalSeconds,
    categories: readCategories(input.indices ?? [], availableCategories),
  };
};

export const toAutomation = (
  id: string,
  monitor: Monitor,
  responses: ActiveResponse[],
  runs: Record<string, ResponseRuns>,
  availableCategories: string[],
): Automation => {
  const linked = getResponseIds(monitor).map(responseId => {
    const config = responses.find(item => item.id === responseId)?.config;
    return {
      id: responseId,
      config,
      runs: config ? runs[config.name] : undefined,
    };
  });
  return {
    id,
    name: monitor.name,
    enabled: monitor.enabled,
    monitor,
    responses: linked,
    form: readForm(monitor, linked[0], availableCategories),
  };
};

/** Automations other than this one that run the response. */
export const getOtherUsers = (
  responseId: string,
  automations: Automation[],
  automationId?: string,
): Automation[] =>
  automations.filter(
    ({ id, responses }) =>
      id !== automationId && responses.some(item => item.id === responseId),
  );

/** Responses that no monitor runs, so they never do anything. */
export const getUnusedResponses = (
  responses: ActiveResponse[],
  automations: Automation[],
): ActiveResponse[] =>
  responses.filter(({ id }) => getOtherUsers(id, automations).length === 0);
