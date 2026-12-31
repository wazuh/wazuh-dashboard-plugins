export type ConditionOperator = 'is' | 'is_not' | 'contains';

export interface Condition {
  field: string;
  operator: ConditionOperator;
  /** Any of them satisfies the condition. `contains` takes a single value. */
  values: string[];
}

export type ConditionMatch = 'all' | 'any';
export type ResponseLocation = 'local' | 'defined-agent' | 'all';
export type ResponseSource = 'own' | 'existing';

/** What the user edits: an active response and the monitor that runs it, as one thing. */
export interface AutomationForm {
  name: string;
  description: string;
  enabled: boolean;
  match: ConditionMatch;
  conditions: Condition[];
  /** Findings data streams to watch. Empty means every category. */
  categories: string[];
  intervalSeconds: number;
  /** `own` creates or edits the response; `existing` only points to another one. */
  responseSource: ResponseSource;
  existingResponseId: string;
  executable: string;
  extraArguments: string;
  revert: boolean;
  timeoutSeconds: number;
  location: ResponseLocation;
  agentId: string;
}

/** Settings of an active response, as the notifications API stores them. */
export interface ActiveResponseSettings {
  executable: string;
  extra_args?: string;
  type: 'stateful' | 'stateless';
  stateful_timeout?: number;
  location: ResponseLocation;
  agent_id?: string;
}

export interface ResponseConfig {
  name: string;
  description?: string;
  config_type: 'active_response';
  is_enabled: boolean;
  active_response: ActiveResponseSettings;
}

/** An active response channel. */
export interface ActiveResponse {
  id: string;
  config: ResponseConfig;
}

export interface MonitorAction {
  id?: string;
  name?: string;
  destination_id?: string;
  [key: string]: unknown;
}

export interface MonitorTrigger {
  document_level_trigger?: {
    id?: string;
    name?: string;
    severity?: string;
    condition?: { script?: { source?: string; lang?: string } };
    actions?: MonitorAction[];
  };
}

export interface MonitorQuery {
  id?: string;
  name: string;
  query: string;
  tags?: string[];
}

export interface Monitor {
  name: string;
  type?: string;
  monitor_type?: string;
  enabled: boolean;
  schedule?: { period?: { interval: number; unit: string } };
  inputs?: {
    doc_level_input?: {
      description?: string;
      indices?: string[];
      queries?: MonitorQuery[];
    };
  }[];
  triggers?: MonitorTrigger[];
  ui_metadata?: Record<string, unknown>;
  [key: string]: unknown;
}

/** Executions of one active response while its records are retained. */
export interface ResponseRuns {
  count: number;
  lastRun: string | null;
}

/** A response an automation runs. `config` is missing when it was deleted. */
export interface LinkedResponse {
  id: string;
  config?: ResponseConfig;
  runs?: ResponseRuns;
}

export interface Automation {
  id: string;
  name: string;
  enabled: boolean;
  monitor: Monitor;
  responses: LinkedResponse[];
  /** Null when the monitor does something this app cannot show without losing part of it. */
  form: AutomationForm | null;
}

export interface AutomationsData {
  automations: Automation[];
  responses: ActiveResponse[];
}

export interface RuleOption {
  id: string;
  title: string;
  level?: string;
  source?: string;
}

/** Label and data type of a findings field. */
export interface FindingField {
  name: string;
  type: string;
}
