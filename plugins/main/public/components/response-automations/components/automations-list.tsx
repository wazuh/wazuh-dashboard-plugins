import React, { useState } from 'react';
import {
  EuiBasicTableColumn,
  EuiButton,
  EuiButtonEmpty,
  EuiCallOut,
  EuiConfirmModal,
  EuiEmptyPrompt,
  EuiFlexGroup,
  EuiFlexItem,
  EuiIcon,
  EuiInMemoryTable,
  EuiLink,
  EuiPageHeader,
  EuiPanel,
  EuiSpacer,
  EuiSwitch,
  EuiText,
} from '@elastic/eui';
import { i18n } from '@osd/i18n';
import { getToasts } from '../../../kibana-services';
import { formatUIDate } from '../../../react-services/time-service';
import {
  getRequestErrorMessage,
  setAutomationEnabled,
  unmuteResponse,
} from '../services/automations-api';
import type {
  Automation,
  AutomationsData,
  LinkedResponse,
  RuleOption,
} from '../types';
import { getUnusedResponses } from '../utils/automation';
import { LOCATION_LABELS, REPLAY_NOTICE } from '../utils/labels';
import { getMonitorUrl, getRunsUrl, openView } from '../utils/navigation';
import { AboutResponseAutomations } from './about-response-automations';
import { ConditionsText } from './conditions-text';
import { DeleteAutomationModal } from './delete-automation-modal';
import { RevertText } from './revert-text';

interface AutomationsListProps {
  data: AutomationsData;
  loading: boolean;
  rules: RuleOption[];
  applications: ReadonlyMap<string, unknown>;
  onReload: () => void;
}

const CreateButton = () => (
  <EuiButton
    fill
    size='s'
    iconType='plusInCircle'
    onClick={() => openView({ view: 'create' })}
    data-test-subj='responseAutomationsCreate'
  >
    {i18n.translate('wazuh.responseAutomations.list.create', {
      defaultMessage: 'Create automation',
    })}
  </EuiButton>
);

const Problem = ({ children }: { children: React.ReactNode }) => (
  <EuiFlexGroup gutterSize='xs' alignItems='center' responsive={false}>
    <EuiFlexItem grow={false}>
      <EuiIcon type='alert' color='warning' />
    </EuiFlexItem>
    <EuiFlexItem>
      <EuiText size='xs'>{children}</EuiText>
    </EuiFlexItem>
  </EuiFlexGroup>
);

const ResponseCell = ({
  response,
  onUnmute,
}: {
  response: LinkedResponse;
  onUnmute: (response: LinkedResponse) => void;
}) => {
  const settings = response.config?.active_response;
  if (!settings) {
    return (
      <Problem>
        {i18n.translate('wazuh.responseAutomations.list.deletedResponse', {
          defaultMessage:
            'Its active response was deleted, so nothing runs. Edit it to choose another one.',
        })}
      </Problem>
    );
  }
  return (
    <div>
      <strong>{settings.executable}</strong>
      <EuiText size='xs' color='subdued'>
        <RevertText
          revert={settings.type === 'stateful'}
          seconds={settings.stateful_timeout ?? 0}
        />
      </EuiText>
      {response.config?.is_enabled === false ? (
        <Problem>
          {i18n.translate('wazuh.responseAutomations.list.muted', {
            defaultMessage: 'Muted, so it does not run.',
          })}{' '}
          <EuiLink onClick={() => onUnmute(response)}>
            {i18n.translate('wazuh.responseAutomations.list.unmute', {
              defaultMessage: 'Unmute',
            })}
          </EuiLink>
        </Problem>
      ) : null}
    </div>
  );
};

const getLocationText = ({ config }: LinkedResponse): string => {
  const settings = config?.active_response;
  if (!settings) {
    return '-';
  }
  return settings.location === 'defined-agent'
    ? i18n.translate('wazuh.responseAutomations.list.agent', {
        defaultMessage: 'Agent {id}',
        values: { id: settings.agent_id },
      })
    : LOCATION_LABELS[settings.location];
};

const RunsCell = ({ response }: { response: LinkedResponse }) => {
  if (!response.config) {
    return <>-</>;
  }
  if (!response.runs) {
    return (
      <EuiText size='s' color='subdued'>
        {i18n.translate('wazuh.responseAutomations.list.noRuns', {
          defaultMessage: 'None',
        })}
      </EuiText>
    );
  }
  return (
    <div>
      <EuiLink href={getRunsUrl(response.config.name)}>
        {i18n.translate('wazuh.responseAutomations.list.runs', {
          defaultMessage: '{count, plural, one {# run} other {# runs}}',
          values: { count: response.runs.count },
        })}
      </EuiLink>
      {response.runs.lastRun ? (
        <EuiText size='xs' color='subdued'>
          {i18n.translate('wazuh.responseAutomations.list.lastRun', {
            defaultMessage: 'Last: {date}',
            values: { date: formatUIDate(response.runs.lastRun) },
          })}
        </EuiText>
      ) : null}
    </div>
  );
};

export const AutomationsList = ({
  data,
  loading,
  rules,
  applications,
  onReload,
}: AutomationsListProps) => {
  const { automations, responses } = data;
  const [toDelete, setToDelete] = useState<Automation | null>(null);
  const [toEnable, setToEnable] = useState<Automation | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const unused = getUnusedResponses(responses, automations);

  const run = async (id: string, action: () => Promise<unknown>) => {
    setBusyId(id);
    try {
      await action();
      onReload();
    } catch (error) {
      getToasts().addDanger({
        title: i18n.translate('wazuh.responseAutomations.list.changeError', {
          defaultMessage: 'The automation was not changed',
        }),
        text: getRequestErrorMessage(error),
      });
    } finally {
      setBusyId(null);
    }
  };
  const unmute = ({ id, config }: LinkedResponse) =>
    config && run(id, () => unmuteResponse(id, config));

  const toggle = (automation: Automation) =>
    automation.enabled
      ? run(automation.id, () => setAutomationEnabled(automation.id, false))
      : setToEnable(automation);
  const enable = ({ id }: Automation) => {
    setToEnable(null);
    run(id, () => setAutomationEnabled(id, true));
  };

  const openMonitor = ({ id }: Automation) =>
    window.location.assign(getMonitorUrl(applications, id));

  const columns: EuiBasicTableColumn<Automation>[] = [
    {
      field: 'name',
      name: i18n.translate('wazuh.responseAutomations.list.columns.name', {
        defaultMessage: 'Name',
      }),
      sortable: true,
      width: '20%',
      render: (name: string, automation) =>
        automation.form ? (
          <EuiLink
            onClick={() => openView({ view: 'edit', id: automation.id })}
            data-test-subj='responseAutomationsEdit'
          >
            {name}
          </EuiLink>
        ) : (
          <EuiLink href={getMonitorUrl(applications, automation.id)}>
            {name}
          </EuiLink>
        ),
    },
    {
      name: i18n.translate('wazuh.responseAutomations.list.columns.when', {
        defaultMessage: 'When a finding matches',
      }),
      width: '28%',
      render: ({ form }: Automation) =>
        form ? (
          <div>
            <ConditionsText
              conditions={form.conditions}
              match={form.match}
              rules={rules}
            />
          </div>
        ) : (
          <EuiText size='s' color='subdued'>
            {i18n.translate('wazuh.responseAutomations.list.advanced', {
              defaultMessage: 'Custom monitor. Edit it in Alerting.',
            })}
          </EuiText>
        ),
    },
    {
      name: i18n.translate('wazuh.responseAutomations.list.columns.run', {
        defaultMessage: 'Run',
      }),
      width: '18%',
      render: (automation: Automation) => (
        <div>
          {automation.responses.map(response => (
            <ResponseCell
              key={response.id}
              response={response}
              onUnmute={unmute}
            />
          ))}
        </div>
      ),
    },
    {
      name: i18n.translate('wazuh.responseAutomations.list.columns.where', {
        defaultMessage: 'On',
      }),
      width: '14%',
      render: (automation: Automation) => (
        <div>
          {automation.responses.map(response => (
            <div key={response.id}>{getLocationText(response)}</div>
          ))}
        </div>
      ),
    },
    {
      name: i18n.translate('wazuh.responseAutomations.list.columns.runs', {
        defaultMessage: 'Last 3 days',
      }),
      width: '12%',
      render: (automation: Automation) => (
        <div>
          {automation.responses.map(response => (
            <RunsCell key={response.id} response={response} />
          ))}
        </div>
      ),
    },
    {
      field: 'enabled',
      name: i18n.translate('wazuh.responseAutomations.list.columns.status', {
        defaultMessage: 'On or off',
      }),
      sortable: true,
      width: '90px',
      render: (enabled: boolean, automation) => (
        <EuiSwitch
          compressed
          showLabel={false}
          label={i18n.translate('wazuh.responseAutomations.list.toggle', {
            defaultMessage: 'Turn {name} on or off',
            values: { name: automation.name },
          })}
          checked={enabled}
          disabled={busyId === automation.id}
          onChange={() => toggle(automation)}
          data-test-subj='responseAutomationsToggle'
        />
      ),
    },
    {
      name: i18n.translate('wazuh.responseAutomations.list.columns.actions', {
        defaultMessage: 'Actions',
      }),
      width: '70px',
      actions: [
        {
          name: i18n.translate('wazuh.responseAutomations.list.edit', {
            defaultMessage: 'Edit',
          }),
          description: i18n.translate(
            'wazuh.responseAutomations.list.editDescription',
            { defaultMessage: 'Edit this automation' },
          ),
          icon: 'pencil',
          type: 'icon',
          available: ({ form }) => Boolean(form),
          onClick: ({ id }) => openView({ view: 'edit', id }),
        },
        {
          name: i18n.translate('wazuh.responseAutomations.list.openMonitor', {
            defaultMessage: 'Open in Alerting',
          }),
          description: i18n.translate(
            'wazuh.responseAutomations.list.openMonitorDescription',
            { defaultMessage: 'Open the monitor of this automation' },
          ),
          icon: 'popout',
          type: 'icon',
          onClick: openMonitor,
        },
        {
          name: i18n.translate('wazuh.responseAutomations.list.delete', {
            defaultMessage: 'Delete',
          }),
          description: i18n.translate(
            'wazuh.responseAutomations.list.deleteDescription',
            { defaultMessage: 'Delete this automation' },
          ),
          icon: 'trash',
          type: 'icon',
          color: 'danger',
          onClick: setToDelete,
          'data-test-subj': 'responseAutomationsDelete',
        },
      ],
    },
  ];

  return (
    <>
      <EuiPageHeader
        pageTitle={i18n.translate('wazuh.responseAutomations.list.title', {
          defaultMessage: 'Response Automations',
        })}
        description={i18n.translate(
          'wazuh.responseAutomations.list.description',
          {
            defaultMessage:
              'Run an action on your agents when a finding matches your conditions.',
          },
        )}
        rightSideItems={[
          ...(automations.length ? [<CreateButton key='create' />] : []),
          <AboutResponseAutomations key='about' />,
        ]}
        bottomBorder
      />
      <EuiSpacer size='m' />
      {unused.length ? (
        <>
          <EuiCallOut
            size='s'
            iconType='unlink'
            title={i18n.translate(
              'wazuh.responseAutomations.list.unusedTitle',
              {
                defaultMessage:
                  '{count, plural, one {An active response never runs, because nothing starts it} other {# active responses never run, because nothing starts them}}',
                values: { count: unused.length },
              },
            )}
            data-test-subj='responseAutomationsUnused'
          >
            {unused.map(({ id, config }) => (
              <EuiFlexGroup
                key={id}
                gutterSize='s'
                alignItems='center'
                responsive={false}
              >
                <EuiFlexItem grow={false}>
                  <EuiText size='s'>{config.name}</EuiText>
                </EuiFlexItem>
                <EuiFlexItem grow={false}>
                  <EuiButtonEmpty
                    size='xs'
                    onClick={() => openView({ view: 'create', response: id })}
                  >
                    {i18n.translate('wazuh.responseAutomations.list.connect', {
                      defaultMessage: 'Choose what starts it',
                    })}
                  </EuiButtonEmpty>
                </EuiFlexItem>
              </EuiFlexGroup>
            ))}
          </EuiCallOut>
          <EuiSpacer size='m' />
        </>
      ) : null}
      <EuiPanel paddingSize='m' hasShadow={false}>
        {automations.length ? (
          <EuiInMemoryTable
            items={automations}
            itemId='id'
            columns={columns}
            loading={loading}
            tableLayout='fixed'
            sorting={{ sort: { field: 'name', direction: 'asc' } }}
            pagination={{ initialPageSize: 25, pageSizeOptions: [10, 25, 50] }}
            search={{
              box: {
                incremental: true,
                placeholder: i18n.translate(
                  'wazuh.responseAutomations.list.search',
                  { defaultMessage: 'Search by name' },
                ),
              },
            }}
            executeQueryOptions={{ defaultFields: ['name'] }}
            data-test-subj='responseAutomationsTable'
          />
        ) : (
          <EuiEmptyPrompt
            iconType='bolt'
            title={
              <h2>
                {i18n.translate('wazuh.responseAutomations.list.emptyTitle', {
                  defaultMessage: 'Respond to threats automatically',
                })}
              </h2>
            }
            body={
              <p>
                {i18n.translate('wazuh.responseAutomations.list.emptyBody', {
                  defaultMessage:
                    'Choose which findings start it, what to run, and on which agents. For example, block an IP address for an hour after repeated failed logins.',
                })}
              </p>
            }
            actions={<CreateButton />}
            data-test-subj='responseAutomationsEmpty'
          />
        )}
      </EuiPanel>
      {toEnable ? (
        <EuiConfirmModal
          title={i18n.translate('wazuh.responseAutomations.list.enableTitle', {
            defaultMessage: 'Turn on {name}?',
            values: { name: toEnable.name },
          })}
          confirmButtonText={i18n.translate(
            'wazuh.responseAutomations.list.enable',
            { defaultMessage: 'Turn on' },
          )}
          cancelButtonText={i18n.translate(
            'wazuh.responseAutomations.list.enableCancel',
            { defaultMessage: 'Cancel' },
          )}
          onConfirm={() => enable(toEnable)}
          onCancel={() => setToEnable(null)}
          data-test-subj='responseAutomationsEnableModal'
        >
          <p>{REPLAY_NOTICE}</p>
        </EuiConfirmModal>
      ) : null}
      {toDelete ? (
        <DeleteAutomationModal
          automation={toDelete}
          automations={automations}
          onClose={() => setToDelete(null)}
          onDeleted={() => {
            setToDelete(null);
            onReload();
          }}
        />
      ) : null}
    </>
  );
};
