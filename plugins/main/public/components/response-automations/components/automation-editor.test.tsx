import '@testing-library/jest-dom';
import React from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { I18nProvider } from '@osd/i18n/react';
import { queryDataTestAttr } from '../../../../test/public/query-attr';
import { RollbackError, saveAutomation } from '../services/automations-api';
import type { Automation, AutomationForm } from '../types';
import {
  buildMonitor,
  buildResponseConfig,
  createEmptyForm,
} from '../utils/automation';
import { AutomationEditor } from './automation-editor';

const mockAddSuccess = jest.fn();

jest.mock('../../../kibana-services', () => ({
  getToasts: () => ({ addSuccess: mockAddSuccess }),
}));
jest.mock('../../../react-services/time-service', () => ({
  formatUIDate: (date: string) => date,
}));
jest.mock('../hooks/use-finding-fields', () => ({
  useFindingFields: () => ({ others: [], getFieldType: () => 'string' }),
}));
jest.mock('../services/agents', () => ({
  fetchAgents: jest.fn().mockResolvedValue([]),
}));
jest.mock('../services/automations-api', () => ({
  ...jest.requireActual('../services/automations-api'),
  fetchFieldValues: jest.fn().mockResolvedValue([]),
  fetchMatchPreview: jest.fn().mockResolvedValue(null),
  saveAutomation: jest.fn(),
}));
jest.mock('./about-response-automations', () => ({
  AboutResponseAutomations: () => null,
}));

const mockSave = saveAutomation as jest.Mock;
const CATEGORIES = ['wazuh-findings-v5-security'];
const form: AutomationForm = {
  ...createEmptyForm(),
  name: 'Block attackers',
  conditions: [{ field: 'wazuh.rule.id', operator: 'is', values: ['r1'] }],
  executable: 'block-ip',
};
const config = buildResponseConfig(form);
const automation: Automation = {
  id: 'monitor-1',
  name: form.name,
  enabled: true,
  monitor: buildMonitor(form, 'response-1', CATEGORIES),
  responses: [{ id: 'response-1', config }],
  form,
};
const onSaved = jest.fn();
const onCancel = jest.fn();

const renderEditor = (props = {}) =>
  render(
    <I18nProvider>
      {' '}
      <AutomationEditor
        data={{ automations: [], responses: [] }}
        rules={[{ id: 'r1', title: 'Too many logins' }]}
        loadingRules={false}
        availableCategories={CATEGORIES}
        onSaved={onSaved}
        onCancel={onCancel}
        {...props}
      />
    </I18nProvider>,
  );
const editing = {
  automation,
  data: {
    automations: [automation],
    responses: [{ id: 'response-1', config }],
  },
};

const get = (testSubj: string) =>
  document.querySelector(queryDataTestAttr(testSubj)) as HTMLElement;
const save = () =>
  act(() => {
    fireEvent.click(get('responseAutomationsSave'));
    return Promise.resolve();
  });
const setName = (value: string) =>
  fireEvent.change(get('responseAutomationsName'), { target: { value } });

describe('AutomationEditor', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSave.mockResolvedValue(undefined);
  });

  it('shows what is missing instead of saving', async () => {
    renderEditor();
    expect(screen.queryByText('Enter a name.')).not.toBeInTheDocument();
    await save();
    expect(screen.getByText('Enter a name.')).toBeInTheDocument();
    expect(
      screen.getByText('Select or enter an executable.'),
    ).toBeInTheDocument();
    expect(mockSave).not.toHaveBeenCalled();
  });

  it('fills in every step from a common response', () => {
    renderEditor();
    fireEvent.click(screen.getByText('Isolate an endpoint'));
    expect(get('responseAutomationsName')).toHaveValue('Isolate an endpoint');
    expect(get('responseAutomationsSummary')).toHaveTextContent(
      'Severity is critical',
    );
  });

  it('asks before a common response replaces what the user entered', () => {
    renderEditor();
    setName('Mine');
    fireEvent.click(screen.getByText('Isolate an endpoint'));
    expect(get('responseAutomationsName')).toHaveValue('Mine');
    fireEvent.click(screen.getByRole('button', { name: 'Replace' }));
    expect(get('responseAutomationsName')).toHaveValue('Isolate an endpoint');
  });

  it('saves the changes and says so', async () => {
    renderEditor(editing);
    setName('Block them');
    await save();
    expect(mockSave).toHaveBeenCalledWith(
      { ...form, name: 'Block them' },
      CATEGORIES,
      automation,
    );
    expect(mockAddSuccess).toHaveBeenCalledWith('Block them was saved');
    expect(onSaved).toHaveBeenCalled();
  });

  it('keeps the form and explains a failed save', async () => {
    mockSave.mockRejectedValue(
      new RollbackError('Bad query.', 'Block attackers'),
    );
    renderEditor(editing);
    await save();
    await waitFor(() =>
      expect(get('responseAutomationsSaveError')).toHaveTextContent(
        'Bad query. The changes to the active response Block attackers could not be undone.',
      ),
    );
    expect(get('responseAutomationsName')).toHaveValue('Block attackers');
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('starts from the existing response it was opened with', () => {
    renderEditor({
      data: { automations: [], responses: [{ id: 'response-1', config }] },
      responseId: 'response-1',
    });
    expect(get('responseAutomationsSummary')).toHaveTextContent('block-ip');
    expect(screen.queryByText('On these agents')).not.toBeInTheDocument();
  });

  it('asks before it discards changes, and only then', () => {
    renderEditor(editing);
    fireEvent.click(get('responseAutomationsCancel'));
    expect(onCancel).toHaveBeenCalledTimes(1);

    setName('Changed');
    fireEvent.click(get('responseAutomationsCancel'));
    expect(onCancel).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }));
    expect(onCancel).toHaveBeenCalledTimes(2);
  });
});
