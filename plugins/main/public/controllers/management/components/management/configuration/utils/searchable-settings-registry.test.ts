/* eslint-disable camelcase -- fixtures reproduce the manager API's field
   names verbatim. */
import { get } from 'lodash';
import {
  searchableSettingsRegistry,
  configurationHeaders,
  configurationHeaderKey,
} from './searchable-settings-registry';
import { getManagerOption } from './manager-schema';
import { webDocumentationLink } from '../../../../../../../common/services/web_documentation';

describe('searchableSettingsRegistry', () => {
  it('has a unique id for every field', () => {
    const ids = searchableSettingsRegistry.map(field => field.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('gives every field a category, label and goto', () => {
    for (const entry of searchableSettingsRegistry) {
      expect(entry.category).toEqual(expect.any(String));
      expect(entry.goto).toEqual(expect.any(String));
      if (entry.kind === 'list') {
        expect(entry.title).toEqual(expect.any(String));
        expect(entry.itemLabel).toEqual(expect.any(Function));
        expect(entry.itemFields.length).toBeGreaterThan(0);
      } else {
        expect(entry.label).toEqual(expect.any(String));
      }
    }
  });

  it('gives every manager field an option of the schema and every agent field an agentPath or agentExtract', () => {
    for (const field of searchableSettingsRegistry) {
      if (field.appliesTo === 'manager') {
        expect(getManagerOption(field.managerPath!).description).toEqual(
          expect.any(String),
        );
        expect(field.agentPath).toBeUndefined();
        expect(field.agentExtract).toBeUndefined();
      } else {
        expect(field.agentPath ?? field.agentExtract).toBeDefined();
        expect(field.managerPath).toBeUndefined();
      }
    }
  });

  const findField = (id: string) => {
    const field = searchableSettingsRegistry.find(f => f.id === id);
    if (!field) {
      throw new Error(`Missing registry field: ${id}`);
    }
    return field;
  };

  it('restricts Windows-only and Who-data (non-Windows) entries by platform', () => {
    const windowsOnlyIds = [
      'integrity-monitoring.registry-limit.enabled',
      'integrity-monitoring.registry-limit.entries',
      'integrity-monitoring.registry-ignore',
      'integrity-monitoring.registry-ignore-sregex',
      'integrity-monitoring.registry',
      'log-collection.windows-events',
    ];
    for (const id of windowsOnlyIds) {
      expect(findField(id).platform).toBe('windows');
    }

    const notWindowsIds = [
      'integrity-monitoring.who-data.restart_audit',
      'integrity-monitoring.who-data.startup_healthcheck',
      'integrity-monitoring.who-data.provider',
      'integrity-monitoring.who-data.queue_size',
      'integrity-monitoring.who-data.audit_key',
    ];
    for (const id of notWindowsIds) {
      expect(findField(id).platform).toBe('not-windows');
    }
  });

  it('has each manager option once', () => {
    const names = searchableSettingsRegistry.flatMap(entry =>
      entry.kind !== 'list' && entry.managerPath
        ? [entry.managerPath.join('.')]
        : [],
    );
    expect(new Set(names).size).toBe(names.length);
  });

  it('inverts only the option that says the opposite of its label', () => {
    expect(
      searchableSettingsRegistry.flatMap(entry =>
        entry.kind !== 'list' && entry.isInverted ? [entry.managerPath] : [],
      ),
    ).toEqual([['auth', 'disabled']]);
  });

  it('resolves the agent-only Global Configuration fields from execd.logging', () => {
    const plain = findField('global-configuration-agent.execd.logging.plain');
    const json = findField('global-configuration-agent.execd.logging.json');
    const content = { execd: { logging: { plain: 'yes', json: 'no' } } };

    expect(plain.render!(get(content, plain.agentPath!))).toBe('yes');
    expect(json.render!(get(content, json.agentPath!))).toBe('no');
  });

  it('resolves policy-monitoring fields from fim.rootcheck', () => {
    const field = findField('policy-monitoring.base_directory');
    const content = { fim: { rootcheck: { base_directory: '/' } } };
    expect(get(content, field.agentPath!)).toBe('/');
  });

  it('places every SCA entry under configuration-assessment, none under policy-monitoring', () => {
    const idsByGoto = (goto: string) =>
      searchableSettingsRegistry
        .filter(entry => entry.goto === goto)
        .map(entry => entry.id);

    expect(idsByGoto('configuration-assessment')).toEqual([
      'configuration-assessment.enabled',
      'configuration-assessment.interval',
      'configuration-assessment.scan_on_start',
      'configuration-assessment.skip_nfs',
      'configuration-assessment.policies',
    ]);
    expect(
      searchableSettingsRegistry.filter(
        entry =>
          entry.goto === 'policy-monitoring' &&
          entry.agentPath?.startsWith('sca.'),
      ),
    ).toEqual([]);

    const policies = findField('configuration-assessment.policies');
    const content = { sca: { policies: ['cis_ubuntu.yml'] } };
    expect(policies.kind).toBe('list');
    expect(policies.kind === 'list' && policies.agentExtract!(content)).toEqual(
      [{ policy: 'cis_ubuntu.yml' }],
    );
    expect(findField('configuration-assessment.enabled').agentPath).toBe(
      'sca.enabled',
    );
  });

  it('resolves client fields from agent.agent, including a batch sub-field', () => {
    const remoteConf = findField('client.remote_conf');
    const batchSize = findField('client.batch.size');
    const content = {
      agent: { agent: { remote_conf: 1, batch: { size: 1000 } } },
    };
    expect(get(content, remoteConf.agentPath!)).toBe(1);
    expect(get(content, batchSize.agentPath!)).toBe(1000);
  });

  it('labels client.endpoint "Path prefix", as Deploy new agent does', () => {
    expect(findField('client.endpoint').label).toBe('Path prefix');
  });

  it('extracts client.endpoint whether manager arrives as an object or a one-element array', () => {
    const field = findField('client.endpoint');
    const asObject = {
      agent: { agent: { manager: { endpoint: 'wazuh-manager' } } },
    };
    const asArray = {
      agent: { agent: { manager: [{ endpoint: 'wazuh-manager' }] } },
    };
    expect(field.agentExtract!(asObject)).toBe('wazuh-manager');
    expect(field.agentExtract!(asArray)).toBe('wazuh-manager');
  });

  it('resolves active-response fields from execd.active-response', () => {
    const field = findField('active-response-agent.ca_verification');
    const content = {
      execd: { 'active-response': { ca_verification: 'yes' } },
    };
    expect(get(content, field.agentPath!)).toBe('yes');
  });

  it('resolves inventory fields from syscollector, including a scan-settings field', () => {
    const disabled = findField('inventory.disabled');
    const hardware = findField('inventory.scan.hardware');
    const content = { syscollector: { disabled: 'no', hardware: 'yes' } };
    expect(disabled.render!(get(content, disabled.agentPath!))).toBe('enabled');
    expect(get(content, hardware.agentPath!)).toBe('yes');
  });

  it('resolves integrity-monitoring fixed tabs from fim.syscheck', () => {
    const general = findField('integrity-monitoring.general.frequency');
    const sync = findField('integrity-monitoring.synchronization.max_eps');
    const fileLimit = findField('integrity-monitoring.file-limit.entries');
    const registryLimit = findField(
      'integrity-monitoring.registry-limit.entries',
    );
    const whoData = findField('integrity-monitoring.who-data.provider');
    const content = {
      fim: {
        syscheck: {
          frequency: 43200,
          synchronization: { max_eps: 10 },
          file_limit: { entries: 100000 },
          registry_limit: { entries: 100000 },
          whodata: { provider: 'ebpf' },
        },
      },
    };
    expect(get(content, general.agentPath!)).toBe(43200);
    expect(get(content, sync.agentPath!)).toBe(10);
    expect(get(content, fileLimit.agentPath!)).toBe(100000);
    expect(get(content, registryLimit.agentPath!)).toBe(100000);
    expect(get(content, whoData.agentPath!)).toBe('ebpf');
  });

  it('excludes the manager-only integrity-monitoring General fields', () => {
    expect(
      searchableSettingsRegistry.find(
        f => f.id === 'integrity-monitoring.general.auto_ignore',
      ),
    ).toBeUndefined();
    expect(
      searchableSettingsRegistry.find(
        f => f.id === 'integrity-monitoring.general.alert_new_files',
      ),
    ).toBeUndefined();
  });

  it('resolves the integrity-monitoring nodiff list from fim.syscheck.nodiff', () => {
    const list = searchableSettingsRegistry.find(
      f => f.id === 'integrity-monitoring.nodiff',
    );
    if (!list || list.kind !== 'list') {
      throw new Error('Missing or wrong-kind: integrity-monitoring.nodiff');
    }
    const content = {
      fim: { syscheck: { nodiff: ['/etc/passwd', '/etc/hosts'] } },
    };
    const items = get(content, list.agentPath!) as string[];
    expect(items).toEqual(['/etc/passwd', '/etc/hosts']);
    expect(list.itemLabel(items[0], 0)).toBe('/etc/passwd');
    expect(list.itemFields).toEqual([{ field: '', label: 'Path' }]);
  });

  it('renders the command status from the inverted `disabled` setting', () => {
    const list = searchableSettingsRegistry.find(
      f => f.id === 'commands.command',
    );
    if (!list || list.kind !== 'list') {
      throw new Error('Missing or wrong-kind: commands.command');
    }
    const status = list.itemFields.find(f => f.field === 'disabled');
    expect(status?.render?.('no')).toBe('enabled');
    expect(status?.render?.('yes')).toBe('disabled');
  });

  describe('configurationHeaders', () => {
    it("gives registration-service's Main settings a description and help, and its SSL settings a description but no help", () => {
      const main =
        configurationHeaders[
          configurationHeaderKey('registration-service', 'Main settings')
        ];
      expect(main.title).toBe('Main settings');
      expect(main.description).toEqual(expect.any(String));
      expect(main.help!.length).toBeGreaterThan(0);

      const ssl =
        configurationHeaders[
          configurationHeaderKey('registration-service', 'SSL settings')
        ];
      expect(ssl.title).toBe('SSL settings');
      expect(ssl.description).toEqual(expect.any(String));
      expect(ssl.help).toBeUndefined();
    });

    it("splits global-configuration's Global tab into two differently-titled, differently-helped groups", () => {
      const logging =
        configurationHeaders[
          configurationHeaderKey('global-configuration', 'Global', 'logging')
        ];
      const agents =
        configurationHeaders[
          configurationHeaderKey('global-configuration', 'Global', 'agents')
        ];
      expect(logging.title).toBe('Logging settings');
      expect(agents.title).toBe('Agent disconnection');
      expect(logging.title).not.toBe(agents.title);
      expect(logging.help).not.toEqual(agents.help);
      expect(
        configurationHeaders[
          configurationHeaderKey('global-configuration', 'Remote', 'agents')
        ].title,
      ).toBe('Agent compatibility');
    });
  });

  it("gives log-collection's Sockets list its own distinct help, not the other tabs' shared set", () => {
    const findList = (id: string) => {
      const entry = searchableSettingsRegistry.find(f => f.id === id);
      if (!entry || entry.kind !== 'list') {
        throw new Error(`Missing registry list: ${id}`);
      }
      return entry;
    };
    const sockets = findList('log-collection.sockets');
    const logs = findList('log-collection.logs');
    const windowsEvents = findList('log-collection.windows-events');
    expect(sockets.help).toBeDefined();
    expect(logs.help).toBeDefined();
    expect(sockets.help).not.toEqual(logs.help);
    expect(logs.help).toEqual(windowsEvents.help);
  });

  it('points every help link to the web documentation', () => {
    const links = [
      ...Object.values(configurationHeaders).flatMap(h => h.help ?? []),
      ...searchableSettingsRegistry.flatMap(entry =>
        entry.kind === 'list' ? entry.help ?? [] : [],
      ),
    ];
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link.href.startsWith(webDocumentationLink(''))).toBe(true);
    }
  });

  it('explains the filters of the journald list', () => {
    const journald = searchableSettingsRegistry.find(
      f => f.id === 'log-collection.journald',
    );
    if (!journald || journald.kind !== 'list') {
      throw new Error('Missing registry list: log-collection.journald');
    }
    const filtersField = journald.itemFields.find(f => f.field === 'filters');
    expect(filtersField?.info).toEqual(expect.any(String));
  });
});
