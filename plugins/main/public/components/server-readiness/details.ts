/*
 * Turns what a daemon reports in `GET /cluster/{node}/status` into something to display, whatever
 * its shape: each daemon sends different fields, and they may nest.
 */
import { i18n } from '@osd/i18n';
import { getStateLabel } from './readiness';

/** `subdued` marks a disabled entry, or a status the dashboard does not know. */
export type DetailHealth = 'success' | 'warning' | 'danger' | 'subdued';

export type DetailValue =
  | { kind: 'boolean'; value: boolean }
  | { kind: 'number'; value: number }
  /** Unix seconds; 0 when it never happened. */
  | { kind: 'time'; value: number }
  | { kind: 'hash'; value: string }
  | { kind: 'status'; value: string; label: string; health: DetailHealth }
  | { kind: 'text'; value: string }
  | { kind: 'empty' };

export interface DetailField {
  kind: 'field';
  key: string;
  label: string;
  value: DetailValue;
}

/** One entry of a group: its state on one line, the rest of its fields below. */
export interface DetailEntry {
  key: string;
  health?: DetailHealth;
  status?: string;
  /** Unix seconds of the entry's time field, when it has one; 0 when it never happened. */
  time?: number;
  timeLabel?: string;
  /** What the line above does not say. */
  children: DetailNode[];
}

/** An object whose values are all objects, such as the content spaces or the modules. */
export interface DetailGroup {
  kind: 'group';
  key: string;
  label: string;
  entries: DetailEntry[];
  /** Entries that are fine, of those enabled. Absent when the entries carry no state. */
  healthy?: number;
  total?: number;
  /** The worst state of its entries. */
  health?: DetailHealth;
}

/** Any other object. */
export interface DetailSection {
  kind: 'section';
  key: string;
  label: string;
  children: DetailNode[];
}

export type DetailNode = DetailField | DetailGroup | DetailSection;

/** Said in the popover header already. */
const HEADER_KEYS = ['ready', 'running'];

/* eslint-disable camelcase -- keys are the manager's field names */
const LABELS: Record<string, () => string> = {
  spaces: () =>
    i18n.translate('wazuh.serverReadiness.field.spaces', {
      defaultMessage: 'Content spaces',
    }),
  ioc: () =>
    i18n.translate('wazuh.serverReadiness.field.ioc', {
      defaultMessage: 'IOC databases',
    }),
  geo: () =>
    i18n.translate('wazuh.serverReadiness.field.geo', {
      defaultMessage: 'GeoIP databases',
    }),
  modules: () =>
    i18n.translate('wazuh.serverReadiness.field.modules', {
      defaultMessage: 'Modules',
    }),
  global: () =>
    i18n.translate('wazuh.serverReadiness.field.global', {
      defaultMessage: 'Global database',
    }),
  keystore: () =>
    i18n.translate('wazuh.serverReadiness.field.keystore', {
      defaultMessage: 'Keystore',
    }),
  enrollment_password: () =>
    i18n.translate('wazuh.serverReadiness.field.enrollmentPassword', {
      defaultMessage: 'Enrollment password',
    }),
  available: () =>
    i18n.translate('wazuh.serverReadiness.field.available', {
      defaultMessage: 'Available',
    }),
  enabled: () =>
    i18n.translate('wazuh.serverReadiness.field.enabled', {
      defaultMessage: 'Enabled',
    }),
  ready: () =>
    i18n.translate('wazuh.serverReadiness.field.ready', {
      defaultMessage: 'Ready',
    }),
  running: () =>
    i18n.translate('wazuh.serverReadiness.field.running', {
      defaultMessage: 'Running',
    }),
  status: () =>
    i18n.translate('wazuh.serverReadiness.field.status', {
      defaultMessage: 'Status',
    }),
  hash: () =>
    i18n.translate('wazuh.serverReadiness.field.hash', {
      defaultMessage: 'Hash',
    }),
  last_successful_update: () =>
    i18n.translate('wazuh.serverReadiness.field.lastSuccessfulUpdate', {
      defaultMessage: 'Last sync',
    }),
  offset: () =>
    i18n.translate('wazuh.serverReadiness.field.offset', {
      defaultMessage: 'Offset',
    }),
  readable: () =>
    i18n.translate('wazuh.serverReadiness.field.readable', {
      defaultMessage: 'Readable',
    }),
  agents_loaded: () =>
    i18n.translate('wazuh.serverReadiness.field.agentsLoaded', {
      defaultMessage: 'Agents loaded',
    }),
  entries_skipped: () =>
    i18n.translate('wazuh.serverReadiness.field.entriesSkipped', {
      defaultMessage: 'Entries skipped',
    }),
  reason: () =>
    i18n.translate('wazuh.serverReadiness.field.reason', {
      defaultMessage: 'Reason',
    }),
};
/* eslint-enable camelcase */

/** `agents_loaded` → `Agents loaded`, for the fields the dashboard does not know yet. */
const humanize = (key: string) => {
  const words = key.replace(/[_-]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export const getFieldLabel = (key: string) => LABELS[key]?.() ?? humanize(key);

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isTimeKey = (key: string) =>
  /(^last_|_update$|_time$|^time$|timestamp|_at$|date)/.test(key);

/** Milliseconds read as seconds, so both work. */
const toSeconds = (value: number) =>
  value > 1e12 ? Math.floor(value / 1000) : value;

const isHash = (key: string, value: string) =>
  /hash|checksum|sha|md5/.test(key) || /^[a-f0-9]{32,}$/i.test(value);

const getStatusHealth = (status: string): DetailHealth => {
  switch (status) {
    case 'ready':
      return 'success';
    case 'updating':
      return 'warning';
    case 'failed':
      return 'danger';
    default:
      return 'subdued';
  }
};

const getStatusLabel = (status: string) => {
  switch (status) {
    case 'ready':
    case 'updating':
    case 'failed':
      return getStateLabel(status);
    default:
      return humanize(status);
  }
};

export const getFieldValue = (key: string, value: unknown): DetailValue => {
  if (value === null || value === undefined || value === '') {
    return { kind: 'empty' };
  }
  if (typeof value === 'boolean') {
    return { kind: 'boolean', value };
  }
  if (typeof value === 'number') {
    return isTimeKey(key)
      ? { kind: 'time', value: toSeconds(value) }
      : { kind: 'number', value };
  }
  const text = Array.isArray(value) ? value.join(', ') : String(value);
  if (key === 'status') {
    return {
      kind: 'status',
      value: text,
      label: getStatusLabel(text),
      health: getStatusHealth(text),
    };
  }
  return isHash(key, text)
    ? { kind: 'hash', value: text }
    : { kind: 'text', value: text };
};

const HEALTH_RANK: DetailHealth[] = ['danger', 'warning', 'success', 'subdued'];

const rank = (health?: DetailHealth) =>
  health ? HEALTH_RANK.indexOf(health) : HEALTH_RANK.length;

const worst = (healths: (DetailHealth | undefined)[]) =>
  healths
    .filter(
      (health): health is DetailHealth => !!health && health !== 'subdued',
    )
    .sort((a, b) => rank(a) - rank(b))[0];

const notAvailableLabel = () =>
  i18n.translate('wazuh.serverReadiness.entry.notAvailable', {
    defaultMessage: 'Not available',
  });

/** The state of an entry, from the fields it has of `enabled`, `status`, `available` and `ready`. */
const getEntryState = (
  entry: Record<string, unknown>,
): { health?: DetailHealth; status?: string; keys: string[] } => {
  const { enabled, status, available, ready } = entry;
  const keys = (
    [
      ['enabled', typeof enabled === 'boolean'],
      ['status', typeof status === 'string' && status !== ''],
      ['available', typeof available === 'boolean'],
      ['ready', typeof ready === 'boolean'],
    ] as [string, boolean][]
  )
    .filter(([, known]) => known)
    .map(([key]) => key);

  if (enabled === false) {
    return {
      health: 'subdued',
      status: i18n.translate('wazuh.serverReadiness.entry.disabled', {
        defaultMessage: 'Disabled',
      }),
      keys,
    };
  }
  if (status === 'failed' || status === 'updating') {
    return {
      health: getStatusHealth(status),
      status: getStatusLabel(status),
      keys,
    };
  }
  if (available === false) {
    return { health: 'danger', status: notAvailableLabel(), keys };
  }
  if (ready === false) {
    return { health: 'danger', status: getStateLabel('notReady'), keys };
  }
  if (typeof status === 'string' && status !== '') {
    return {
      health: getStatusHealth(status),
      status: getStatusLabel(status),
      keys,
    };
  }
  if (available === true) {
    return {
      health: 'success',
      status: i18n.translate('wazuh.serverReadiness.entry.available', {
        defaultMessage: 'Available',
      }),
      keys,
    };
  }
  if (ready === true) {
    return { health: 'success', status: getStateLabel('ready'), keys };
  }
  return { keys };
};

type ToNodes = (object: Record<string, unknown>) => DetailNode[];

const toEntry = (
  key: string,
  value: unknown,
  toNodes: ToNodes,
): DetailEntry => {
  if (!isObject(value)) {
    return { key, children: [] };
  }
  const { health, status, keys } = getEntryState(value);
  const timeKey = Object.keys(value).find(
    field => isTimeKey(field) && typeof value[field] === 'number',
  );
  const shown = new Set([...keys, ...(timeKey ? [timeKey] : [])]);
  return {
    key,
    health,
    status,
    ...(timeKey
      ? {
          time: toSeconds(value[timeKey] as number),
          timeLabel: getFieldLabel(timeKey),
        }
      : {}),
    children: toNodes(
      Object.fromEntries(
        Object.entries(value).filter(([field]) => !shown.has(field)),
      ),
    ),
  };
};

const toGroup = (
  key: string,
  value: Record<string, unknown>,
  toNodes: ToNodes,
): DetailGroup => {
  const entries = Object.entries(value)
    .map(([name, entry]) => toEntry(name, entry, toNodes))
    .sort(
      (a, b) => rank(a.health) - rank(b.health) || a.key.localeCompare(b.key),
    );
  const withState = entries.filter(({ health }) => health);
  const enabled = entries.filter(
    entry => (value[entry.key] as Record<string, unknown>)?.enabled !== false,
  );
  return {
    kind: 'group',
    key,
    label: getFieldLabel(key),
    entries,
    ...(withState.length
      ? {
          healthy: enabled.filter(({ health }) => health === 'success').length,
          total: enabled.length,
          health: worst(entries.map(({ health }) => health)),
        }
      : {}),
  };
};

/** Fields first, then the objects, in the order the manager sent them. */
const toNodes: ToNodes = object => {
  const nodes = Object.entries(object).map(([key, value]): DetailNode => {
    // A list of objects reads as a group of entries numbered from 1.
    const nested =
      Array.isArray(value) && value.some(isObject)
        ? Object.fromEntries(
            value.map((item, index) => [String(index + 1), item]),
          )
        : value;
    if (!isObject(nested) || !Object.keys(nested).length) {
      return {
        kind: 'field',
        key,
        label: getFieldLabel(key),
        value: getFieldValue(key, isObject(nested) ? undefined : nested),
      };
    }
    return Object.values(nested).every(isObject)
      ? toGroup(key, nested, toNodes)
      : {
          kind: 'section',
          key,
          label: getFieldLabel(key),
          children: toNodes(nested),
        };
  });
  return [
    ...nodes.filter(({ kind }) => kind === 'field'),
    ...nodes.filter(({ kind }) => kind !== 'field'),
  ];
};

/** Everything a daemon reports but `ready` and `running`, which the popover header says. */
export const getDaemonDetails = (daemon: unknown): DetailNode[] =>
  isObject(daemon)
    ? toNodes(
        Object.fromEntries(
          Object.entries(daemon).filter(([key]) => !HEADER_KEYS.includes(key)),
        ),
      )
    : [];
