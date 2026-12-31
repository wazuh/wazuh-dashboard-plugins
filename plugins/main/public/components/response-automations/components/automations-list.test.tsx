/* eslint-disable camelcase -- payloads of the notifications API */
import '@testing-library/jest-dom';
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { I18nProvider } from '@osd/i18n/react';
import { queryDataTestAttr } from '../../../../test/public/query-attr';
import {
  setAutomationEnabled,
  unmuteResponse,
} from '../services/automations-api';
import type { Automation, AutomationForm } from '../types';
import {
  buildMonitor,
  buildResponseConfig,
  createEmptyForm,
} from '../utils/automation';
import { openView } from '../utils/navigation';
import { AutomationsList } from './automations-list';

jest.mock('../../../kibana-services', () => ({
  getToasts: () => ({ addDanger: jest.fn(), addSuccess: jest.fn() }),
}));
jest.mock('../../../react-services/time-service', () => ({
  formatUIDate: (date: string) => date,
}));
jest.mock('../services/automations-api', () => ({
  getOwnResponses: () => [],
  getRequestErrorMessage: String,
  setAutomationEnabled: jest.fn().mockResolvedValue(undefined),
  unmuteResponse: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../utils/navigation', () => ({
  getMonitorUrl: () => '/monitor',
  getRunsUrl: () => '/runs',
  openView: jest.fn(),
}));
jest.mock('./about-response-automations', () => ({
  AboutResponseAutomations: () => null,
}));

const form: AutomationForm = {
  ...createEmptyForm(),
  name: 'Block attackers',
  conditions: [{ field: 'wazuh.rule.id', operator: 'is', values: ['r1'] }],
  executable: 'block-ip',
  revert: true,
  timeoutSeconds: 600,
};
const config = buildResponseConfig(form);
const automation: Automation = {
  id: 'monitor-1',
  name: form.name,
  enabled: true,
  monitor: buildMonitor(form, 'response-1', []),
  responses: [{ id: 'response-1', config }],
  form,
};
const onReload = jest.fn();

const renderList = (
  automations: Automation[],
  responses = [{ id: 'response-1', config }],
) =>
  render(
    <I18nProvider>
      {' '}
      <AutomationsList
        data={{ automations, responses }}
        loading={false}
        rules={[{ id: 'r1', title: 'Too many logins' }]}
        applications={new Map()}
        onReload={onReload}
      />
    </I18nProvider>,
  );

const get = (testSubj: string) =>
  document.querySelector(queryDataTestAttr(testSubj)) as HTMLElement;

describe('AutomationsList', () => {
  beforeEach(() => jest.clearAllMocks());

  it('invites to create the first automation', () => {
    renderList([], []);
    fireEvent.click(get('responseAutomationsCreate'));
    expect(openView).toHaveBeenCalledWith({ view: 'create' });
  });

  it('describes when each one runs, with the title of the rule', () => {
    renderList([automation]);
    const row = get('responseAutomationsTable');
    expect(row).toHaveTextContent('Detection rule is Too many logins');
    expect(row).toHaveTextContent('block-ip');
    expect(row).toHaveTextContent('Undone after 10 minutes');
  });

  it('turns one off at once', async () => {
    renderList([automation]);
    fireEvent.click(get('responseAutomationsToggle'));
    expect(setAutomationEnabled).toHaveBeenCalledWith('monitor-1', false);
    await waitFor(() => expect(onReload).toHaveBeenCalled());
  });

  it('warns about the findings it missed before turning one on', async () => {
    renderList([{ ...automation, enabled: false }]);
    fireEvent.click(get('responseAutomationsToggle'));
    expect(setAutomationEnabled).not.toHaveBeenCalled();
    expect(
      screen.getByText(/findings that arrived while it was off/),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Turn on' }));
    expect(setAutomationEnabled).toHaveBeenCalledWith('monitor-1', true);
    await waitFor(() => expect(onReload).toHaveBeenCalled());
  });

  it('offers to connect the responses that nothing starts', () => {
    renderList([]);
    fireEvent.click(screen.getByText('Choose what starts it'));
    expect(openView).toHaveBeenCalledWith({
      view: 'create',
      response: 'response-1',
    });
  });

  it('says why a muted or deleted response does not run', async () => {
    const muted = { ...config, is_enabled: false };
    renderList([
      { ...automation, responses: [{ id: 'response-1', config: muted }] },
      { ...automation, id: 'monitor-2', responses: [{ id: 'gone' }] },
    ]);
    expect(
      screen.getByText(/Its active response was deleted/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByText('Unmute'));
    expect(unmuteResponse).toHaveBeenCalledWith('response-1', muted);
    await waitFor(() => expect(onReload).toHaveBeenCalled());
  });

  it('sends the monitors it cannot show to Alerting', () => {
    renderList([{ ...automation, form: null }]);
    expect(screen.getByText(/Custom monitor/)).toBeInTheDocument();
    expect(screen.getByText('Block attackers').closest('a')).toHaveAttribute(
      'href',
      '/monitor',
    );
  });
});
