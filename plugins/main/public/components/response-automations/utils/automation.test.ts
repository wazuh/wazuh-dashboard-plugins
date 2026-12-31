/* eslint-disable camelcase -- payloads of the alerting and notifications APIs */
import {
  buildMonitor,
  buildResponseConfig,
  createEmptyForm,
  getUnusedResponses,
  readForm,
  toAutomation,
} from './automation';
import type { AutomationForm, LinkedResponse, Monitor } from '../types';

const CATEGORIES = ['wazuh-findings-v5-other', 'wazuh-findings-v5-security'];

const form: AutomationForm = {
  ...createEmptyForm(),
  name: ' Block attackers ',
  description: 'Why',
  conditions: [
    { field: 'wazuh.rule.id', operator: 'is', values: ['r1', 'r2'] },
    { field: 'user.name', operator: 'is_not', values: ['admin'] },
  ],
  executable: 'block-ip',
  revert: true,
  timeoutSeconds: 3600,
  location: 'defined-agent',
  agentId: '007',
  extraArguments: '10.0.0.1',
};

describe('buildResponseConfig', () => {
  it('sends the settings that apply', () => {
    expect(buildResponseConfig(form)).toEqual({
      name: 'Block attackers',
      description: 'Why',
      config_type: 'active_response',
      is_enabled: true,
      active_response: {
        executable: 'block-ip',
        type: 'stateful',
        stateful_timeout: 3600,
        location: 'defined-agent',
        agent_id: '007',
        extra_args: '10.0.0.1',
      },
    });
  });

  it('leaves out the ones that do not', () => {
    expect(
      buildResponseConfig({
        ...form,
        revert: false,
        location: 'local',
        extraArguments: ' ',
      }).active_response,
    ).toEqual({ executable: 'block-ip', type: 'stateless', location: 'local' });
  });

  it('keeps a response muted when it is edited', () => {
    const current = { ...buildResponseConfig(form), is_enabled: false };
    expect(buildResponseConfig(form, current).is_enabled).toBe(false);
  });
});

describe('buildMonitor', () => {
  const monitor = buildMonitor(form, 'response-1', CATEGORIES);
  const trigger = monitor.triggers?.[0].document_level_trigger;

  it('watches every category with a single query', () => {
    const input = monitor.inputs?.[0].doc_level_input;
    expect(input?.indices).toEqual(CATEGORIES);
    expect(input?.queries).toHaveLength(1);
    expect(trigger?.condition?.script?.source).toBe('query[name=conditions]');
  });

  it('runs the response once per finding, with the message the indexer reads', () => {
    expect(trigger?.actions).toHaveLength(1);
    expect(trigger?.actions?.[0]).toMatchObject({
      destination_id: 'response-1',
      message_template: { source: '{{ctx.alerts.0.related_doc_ids}}' },
      action_execution_policy: {
        action_execution_scope: { per_alert: { actionable_alerts: [] } },
      },
    });
    expect(trigger?.actions?.[0].id).toMatch(/^activeResponse/);
  });

  it('keeps what the form does not edit', () => {
    const current: Monitor = {
      ...monitor,
      owner: 'alerting',
      id: 'read-only',
      triggers: [
        {
          document_level_trigger: {
            ...trigger,
            id: 'trigger-1',
            severity: '3',
            actions: [
              {
                ...trigger?.actions?.[0],
                id: 'activeResponse9',
                throttle_enabled: true,
                throttle: { value: 5, unit: 'MINUTES' },
              },
            ],
          },
        },
      ],
    };
    const updated = buildMonitor(form, 'response-2', CATEGORIES, current);
    expect(updated.owner).toBe('alerting');
    expect(updated).not.toHaveProperty('id');
    expect(updated.triggers?.[0].document_level_trigger).toMatchObject({
      id: 'trigger-1',
      severity: '3',
      actions: [
        {
          id: 'activeResponse9',
          destination_id: 'response-2',
          throttle_enabled: true,
        },
      ],
    });
  });
});

describe('readForm', () => {
  const linked: LinkedResponse = {
    id: 'response-1',
    config: buildResponseConfig(form),
  };
  const monitor = buildMonitor(form, 'response-1', CATEGORIES);

  it('reads back what it saved', () => {
    expect(readForm(monitor, linked, CATEGORIES)).toEqual({
      ...form,
      name: 'Block attackers',
    });
  });

  it('does not offer to edit a monitor with more than it can show', () => {
    const [trigger] = monitor.triggers as NonNullable<Monitor['triggers']>;
    expect(
      readForm({ ...monitor, triggers: [trigger, trigger] }, linked),
    ).toBeNull();
    expect(
      readForm(
        { ...monitor, schedule: { period: { interval: 1, unit: 'HOURS' } } },
        linked,
      ),
    ).toBeNull();
  });
});

describe('getUnusedResponses', () => {
  it('finds the responses that nothing runs', () => {
    const responses = ['response-1', 'response-2'].map(id => ({
      id,
      config: { ...buildResponseConfig(form), name: id },
    }));
    const automation = toAutomation(
      'm',
      buildMonitor(form, 'response-1', CATEGORIES),
      responses,
      { 'response-1': { count: 2, lastRun: null } },
      CATEGORIES,
    );
    expect(automation.responses[0].runs?.count).toBe(2);
    expect(getUnusedResponses(responses, [automation])).toEqual([responses[1]]);
  });
});
