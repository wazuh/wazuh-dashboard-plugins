/* eslint-disable camelcase -- the manager API responses are snake_case */
import {
  DetailGroup,
  DetailSection,
  getDaemonDetails,
  getFieldLabel,
  getFieldValue,
} from './details';

// Shapes returned by `GET /cluster/{node}/status` on a 5.0.0 manager.
const analysisd = {
  ready: false,
  running: true,
  spaces: {
    custom: {
      available: false,
      enabled: false,
      status: 'ready',
      hash: '',
      last_successful_update: 0,
    },
    standard: {
      available: true,
      enabled: true,
      status: 'ready',
      hash: 'dd0772fe04daa067ae3e39d255cfbbe37bbb87c37a9d4a41b5c0a05e6536e31b',
      last_successful_update: 1796814890,
    },
  },
  ioc: {
    url_full: {
      available: true,
      status: 'ready',
      hash: 'e9e6f80ecda0dd0b339bdea66f2236ce13e01ff17f2ed5aec7c10c63353bf6de',
      last_successful_update: 1796815222,
    },
    hash_sha1: {
      available: false,
      status: 'failed',
      hash: '',
      last_successful_update: 0,
    },
    connection: {
      available: true,
      status: 'updating',
      hash: '',
      last_successful_update: 1796815215,
    },
  },
};

const modulesd = {
  ready: true,
  running: true,
  modules: {
    'vulnerability-detector': {
      available: true,
      enabled: true,
      last_successful_update: 1796833321,
      offset: 867384,
      status: 'ready',
    },
    'inventory-sync': { available: true },
    'task-manager': { available: true },
  },
};

const remoted = {
  ready: true,
  running: true,
  keystore: { readable: true, agents_loaded: 2, entries_skipped: 0 },
  enrollment_password: { ready: true },
};

const group = (nodes: ReturnType<typeof getDaemonDetails>, key: string) =>
  nodes.find(node => node.key === key) as DetailGroup;

describe('getDaemonDetails', () => {
  it('leaves out ready and running, which the header says', () => {
    expect(getDaemonDetails({ ready: true, running: true })).toEqual([]);
    expect(getDaemonDetails(undefined)).toEqual([]);
  });

  it('turns objects of objects into groups, worst entries first', () => {
    const ioc = group(getDaemonDetails(analysisd), 'ioc');
    expect(ioc).toMatchObject({
      kind: 'group',
      label: 'IOC databases',
      healthy: 1,
      total: 3,
      health: 'danger',
    });
    expect(
      ioc.entries.map(({ key, health, status }) => [key, health, status]),
    ).toEqual([
      ['hash_sha1', 'danger', 'Sync failed'],
      ['connection', 'warning', 'Syncing'],
      ['url_full', 'success', 'Ready'],
    ]);
  });

  it('puts the state and time of an entry on its line, and the rest below', () => {
    const [failed, , ready] = group(getDaemonDetails(analysisd), 'ioc').entries;
    expect(failed).toMatchObject({ time: 0, timeLabel: 'Last sync' });
    expect(failed.children).toEqual([
      { kind: 'field', key: 'hash', label: 'Hash', value: { kind: 'empty' } },
    ]);
    expect(ready.time).toBe(1796815222);
    expect(ready.children[0]).toMatchObject({
      key: 'hash',
      value: { kind: 'hash' },
    });
  });

  it('marks disabled entries and leaves them out of the count', () => {
    const spaces = group(getDaemonDetails(analysisd), 'spaces');
    expect(spaces).toMatchObject({ healthy: 1, total: 1, health: 'success' });
    expect(
      spaces.entries.map(({ key, health, status }) => [key, health, status]),
    ).toEqual([
      ['standard', 'success', 'Ready'],
      ['custom', 'subdued', 'Disabled'],
    ]);
  });

  it('handles entries of different shapes in one group', () => {
    const modules = group(getDaemonDetails(modulesd), 'modules');
    expect(modules).toMatchObject({ healthy: 3, total: 3 });
    const [inventory, task, feed] = modules.entries;
    expect([inventory.key, inventory.status, inventory.children]).toEqual([
      'inventory-sync',
      'Available',
      [],
    ]);
    expect(task.key).toBe('task-manager');
    expect(feed.key).toBe('vulnerability-detector');
    expect(feed.children).toEqual([
      {
        kind: 'field',
        key: 'offset',
        label: 'Offset',
        value: { kind: 'number', value: 867384 },
      },
    ]);
  });

  it('turns other objects into sections of fields', () => {
    const [keystore, password] = getDaemonDetails(remoted) as DetailSection[];
    expect(keystore).toMatchObject({ kind: 'section', label: 'Keystore' });
    expect(keystore.children.map(({ label }) => label)).toEqual([
      'Readable',
      'Agents loaded',
      'Entries skipped',
    ]);
    expect(password).toMatchObject({
      kind: 'section',
      label: 'Enrollment password',
      children: [{ label: 'Ready', value: { kind: 'boolean', value: true } }],
    });
  });

  it('lists fields before objects, and follows nesting of any depth', () => {
    const nodes = getDaemonDetails({
      ready: false,
      running: true,
      reason: 'Timeout',
      cache: {
        size: 3,
        shards: { a: { available: true }, b: { available: false } },
      },
      peers: [{ name: 'node02', ready: true }],
      tags: ['x', 'y'],
    });
    expect(nodes.map(({ kind, key }) => `${kind}:${key}`)).toEqual([
      'field:reason',
      'field:tags',
      'section:cache',
      'group:peers',
    ]);
    const cache = nodes[2] as DetailSection;
    expect(cache.children.map(({ kind, key }) => `${kind}:${key}`)).toEqual([
      'field:size',
      'group:shards',
    ]);
    expect((nodes[3] as DetailGroup).entries[0]).toMatchObject({
      key: '1',
      status: 'Ready',
    });
    expect(nodes[1]).toMatchObject({ value: { kind: 'text', value: 'x, y' } });
  });

  it('counts entries that carry no state', () => {
    const [nested] = getDaemonDetails({
      nested: { a: { size: 1 }, b: { size: 2 } },
    }) as DetailGroup[];
    expect(nested.total).toBeUndefined();
    expect(nested.entries.map(({ key, health }) => [key, health])).toEqual([
      ['a', undefined],
      ['b', undefined],
    ]);
  });
});

describe('getFieldValue', () => {
  it('reads times in seconds or milliseconds', () => {
    expect(getFieldValue('last_successful_update', 0)).toEqual({
      kind: 'time',
      value: 0,
    });
    expect(getFieldValue('updated_at', 1796814890000)).toEqual({
      kind: 'time',
      value: 1796814890,
    });
  });

  it('knows statuses, hashes and empty values', () => {
    expect(getFieldValue('status', 'updating')).toMatchObject({
      kind: 'status',
      label: 'Syncing',
      health: 'warning',
    });
    expect(getFieldValue('status', 'paused')).toMatchObject({
      label: 'Paused',
      health: 'subdued',
    });
    expect(getFieldValue('checksum', 'abc').kind).toBe('hash');
    expect(getFieldValue('id', 'a'.repeat(32)).kind).toBe('hash');
    expect(getFieldValue('hash', '')).toEqual({ kind: 'empty' });
    expect(getFieldValue('name', null)).toEqual({ kind: 'empty' });
  });
});

describe('getFieldLabel', () => {
  it('names known fields and makes the rest readable', () => {
    expect(getFieldLabel('last_successful_update')).toBe('Last sync');
    expect(getFieldLabel('queue_size')).toBe('Queue size');
    expect(getFieldLabel('content-updater')).toBe('Content updater');
  });
});
