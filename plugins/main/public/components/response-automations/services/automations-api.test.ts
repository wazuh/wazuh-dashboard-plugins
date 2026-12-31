/* eslint-disable camelcase -- payloads of the alerting and notifications APIs */
import { getHttp } from '../../../kibana-services';
import { FINDINGS_CATEGORIES } from '../constants';
import type { Automation, AutomationForm } from '../types';
import {
  buildMonitor,
  buildResponseConfig,
  createEmptyForm,
} from '../utils/automation';
import {
  deleteAutomation,
  fetchAutomations,
  fetchCategories,
  RollbackError,
  saveAutomation,
  setAutomationEnabled,
} from './automations-api';

jest.mock('../../../kibana-services', () => ({ getHttp: jest.fn() }));

const http = {
  get: jest.fn(),
  post: jest.fn(),
  put: jest.fn(),
  delete: jest.fn(),
};

const CATEGORIES = ['wazuh-findings-v5-security'];
const MONITORS = '/api/alerting/monitors';
const CREATE_RESPONSE = '/api/notifications/create_config';
const UPDATE_RESPONSE = '/api/notifications/update_config/response-1';
const DELETE_RESPONSES = '/api/notifications/delete_configs';

const form: AutomationForm = {
  ...createEmptyForm(),
  name: 'Block attackers',
  conditions: [{ field: 'wazuh.rule.id', operator: 'is', values: ['r1'] }],
  executable: 'block-ip',
};
const config = buildResponseConfig(form);
const monitor = buildMonitor(form, 'response-1', CATEGORIES);
const automation: Automation = {
  id: 'monitor-1',
  name: form.name,
  enabled: true,
  monitor,
  responses: [{ id: 'response-1', config }],
  form,
};

const ok = (resp: unknown = {}) => ({ ok: true, resp });
const failed = (resp: string) => ({ ok: false, resp });
const readBody = ([, options]: [string, { body: string }]) =>
  JSON.parse(options.body);

beforeEach(() => {
  jest.resetAllMocks();
  (getHttp as jest.Mock).mockReturnValue(http);
  http.put.mockResolvedValue(ok());
  http.delete.mockResolvedValue(ok());
  http.get.mockResolvedValue(ok(monitor));
});

describe('saveAutomation', () => {
  const replyToPost = (monitorReplies: unknown[]) =>
    http.post.mockImplementation((route: string) =>
      Promise.resolve(
        route === CREATE_RESPONSE
          ? { config_id: 'response-1' }
          : monitorReplies.shift(),
      ),
    );

  it('creates the response and then the monitor that runs it', async () => {
    replyToPost([ok()]);
    await saveAutomation(form, CATEGORIES);

    expect(http.post.mock.calls.map(([route]) => route)).toEqual([
      CREATE_RESPONSE,
      MONITORS,
    ]);
    const { triggers } = readBody(http.post.mock.calls[1]);
    expect(triggers[0].document_level_trigger.actions[0].destination_id).toBe(
      'response-1',
    );
  });

  it('deletes the new response when the monitor is rejected', async () => {
    replyToPost([failed('Bad query')]);

    await expect(saveAutomation(form, CATEGORIES)).rejects.toThrow('Bad query');
    expect(http.delete).toHaveBeenCalledWith(DELETE_RESPONSES, {
      query: { config_id_list: ['response-1'] },
    });
  });

  it('names what was left behind when it cannot be undone', async () => {
    replyToPost([failed('Bad query')]);
    http.delete.mockRejectedValue(new Error('No connection'));

    const error = await saveAutomation(form, CATEGORIES).catch(e => e);
    expect(error).toBeInstanceOf(RollbackError);
    expect(error).toMatchObject({
      reason: 'Bad query',
      responseName: 'Block attackers',
    });
  });

  it('tries again while the indexer creates another monitor', async () => {
    jest.useFakeTimers();
    replyToPost([
      failed('Too many concurrent monitor creation requests, please retry'),
      ok(),
    ]);
    const saved = saveAutomation(form, CATEGORIES);
    for (let turn = 0; turn < 10; turn++) {
      // eslint-disable-next-line no-await-in-loop -- let the pending promises reach the timer
      await Promise.resolve();
    }
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
    await saved;

    expect(http.post).toHaveBeenCalledTimes(3);
    expect(http.delete).not.toHaveBeenCalled();
  });

  it('only creates the monitor when it uses an existing response', async () => {
    replyToPost([ok()]);
    await saveAutomation(
      { ...form, responseSource: 'existing', existingResponseId: 'other' },
      CATEGORIES,
    );

    expect(http.post.mock.calls.map(([route]) => route)).toEqual([MONITORS]);
  });

  it('restores the response when an edited monitor is rejected', async () => {
    http.put.mockImplementation((route: string) =>
      Promise.resolve(route.startsWith(MONITORS) ? failed('Bad query') : {}),
    );

    await expect(
      saveAutomation(
        { ...form, executable: 'disable-account' },
        CATEGORIES,
        automation,
      ),
    ).rejects.toThrow('Bad query');
    const updates = http.put.mock.calls.filter(
      ([route]) => route === UPDATE_RESPONSE,
    );
    expect(
      updates.map(call => readBody(call).config.active_response.executable),
    ).toEqual(['disable-account', 'block-ip']);
  });
});

describe('setAutomationEnabled', () => {
  it('changes only the state of the monitor', async () => {
    await setAutomationEnabled('monitor-1', false);

    const [route] = http.put.mock.calls[0];
    expect(route).toBe(`${MONITORS}/monitor-1`);
    expect(readBody(http.put.mock.calls[0])).toMatchObject({
      name: monitor.name,
      enabled: false,
      inputs: monitor.inputs,
      triggers: monitor.triggers,
    });
  });
});

describe('deleteAutomation', () => {
  it('keeps the response when the monitor cannot be deleted', async () => {
    http.delete.mockResolvedValue(failed('Not allowed'));

    await expect(deleteAutomation('monitor-1', ['response-1'])).rejects.toThrow(
      'Not allowed',
    );
    expect(http.delete).toHaveBeenCalledTimes(1);
  });

  it('deletes the monitor and then its response', async () => {
    await deleteAutomation('monitor-1', ['response-1']);

    expect(http.delete.mock.calls.map(([route]) => route)).toEqual([
      `${MONITORS}/monitor-1`,
      DELETE_RESPONSES,
    ]);
  });
});

describe('fetchCategories', () => {
  it('returns the data streams that exist', async () => {
    http.post.mockResolvedValue(
      ok([{ index: '.ds-wazuh-findings-v5-security-000001' }]),
    );
    expect(await fetchCategories()).toEqual(CATEGORIES);
  });

  it('returns every known one when they cannot be listed', async () => {
    http.post.mockRejectedValue(new Error('Forbidden'));
    expect(await fetchCategories()).toEqual(FINDINGS_CATEGORIES);
  });
});

describe('fetchAutomations', () => {
  beforeEach(() => {
    http.get.mockResolvedValue({
      config_list: [{ config_id: 'response-1', config }],
    });
  });

  it('joins each monitor with its response and its runs', async () => {
    http.post.mockImplementation((route: string) =>
      Promise.resolve(
        route === `${MONITORS}/_search`
          ? ok({ hits: { hits: [{ _id: 'monitor-1', _source: monitor }] } })
          : ok({
              aggregations: {
                names: {
                  buckets: [
                    {
                      key: 'Block attackers',
                      doc_count: 2,
                      last: { value_as_string: '2026-12-31T10:00:00.000Z' },
                    },
                  ],
                },
              },
            }),
      ),
    );

    const { automations } = await fetchAutomations(CATEGORIES);
    expect(automations).toHaveLength(1);
    expect(automations[0]).toMatchObject({
      id: 'monitor-1',
      form: { executable: 'block-ip' },
      responses: [{ id: 'response-1', runs: { count: 2 } }],
    });
  });

  it('still lists them when the runs cannot be read', async () => {
    http.post.mockImplementation((route: string) =>
      route === `${MONITORS}/_search`
        ? Promise.resolve(
            ok({ hits: { hits: [{ _id: 'monitor-1', _source: monitor }] } }),
          )
        : Promise.reject(new Error('Forbidden')),
    );

    const { automations } = await fetchAutomations(CATEGORIES);
    expect(automations).toHaveLength(1);
  });
});
