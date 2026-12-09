import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import {
  FieldPolicyDraftEntry,
  FieldPolicyList,
  groupFieldPolicyRows,
} from './field-policy-list';

const ENTRIES: FieldPolicyDraftEntry[] = [
  { field: 'source.ip', action: 'anonymize' },
  { field: 'wazuh.agent.name', action: 'anonymize' },
  { field: 'custom.secret', action: 'never' },
  { field: 'wazuh.agent.id', action: 'allow' },
];

describe('groupFieldPolicyRows', () => {
  it('groups rows in catalog order, keeping draft order and indexes inside a group', () => {
    const { groups, newRows } = groupFieldPolicyRows(ENTRIES, '');

    expect(groups.map(({ group }) => group.id)).toEqual([
      'agents',
      'network',
      'other',
    ]);
    expect(
      groups[0].rows.map(({ entry, index, label }) => [
        entry.field,
        index,
        label,
      ]),
    ).toEqual([
      ['wazuh.agent.name', 1, 'Agent name'],
      ['wazuh.agent.id', 3, 'Agent ID'],
    ]);
    expect(groups[2].rows[0].label).toBeUndefined();
    expect(newRows).toEqual([]);
  });

  it.each([
    ['a label', 'agent id', ['wazuh.agent.id']],
    ['an id', 'SOURCE.IP', ['source.ip']],
    ['a group name', 'network', ['source.ip']],
    ['a custom id', 'secret', ['custom.secret']],
  ])('matches %s', (_kind, filter, expected) => {
    const { groups } = groupFieldPolicyRows(ENTRIES, filter);
    expect(
      groups.flatMap(({ rows }) => rows.map(({ entry }) => entry.field)),
    ).toEqual(expected);
  });

  it('keeps rows added in this session apart and outside the filter', () => {
    const { groups, newRows } = groupFieldPolicyRows(
      [...ENTRIES, { field: '', action: 'anonymize', _isNew: true }],
      'no such field',
    );

    expect(groups).toEqual([]);
    expect(newRows).toEqual([
      { entry: { field: '', action: 'anonymize', _isNew: true }, index: 4 },
    ]);
  });
});

describe('FieldPolicyList', () => {
  const renderList = (entries: FieldPolicyDraftEntry[] = ENTRIES) => {
    const handlers = {
      onChange: jest.fn(),
      onRemove: jest.fn(),
      onAdd: jest.fn(),
    };
    render(<FieldPolicyList entries={entries} {...handlers} />);
    return handlers;
  };

  it('opens and closes a group, showing its row count while closed', () => {
    renderList();

    const agents = screen.getByRole('button', { name: /^agents$/i });
    expect(agents).toHaveAttribute('aria-expanded', 'false');
    expect(
      document.querySelector(
        '[data-test-subj="fieldPolicyGroup-agents"] .euiNotificationBadge',
      ),
    ).toHaveTextContent('2');
    expect(screen.queryByText('wazuh.agent.id')).not.toBeInTheDocument();

    fireEvent.click(agents);
    expect(agents).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('wazuh.agent.id')).toBeInTheDocument();

    fireEvent.click(agents);
    expect(screen.queryByText('wazuh.agent.id')).not.toBeInTheDocument();
  });

  it('reports action changes and removals by draft index', () => {
    const { onChange, onRemove } = renderList();

    fireEvent.click(screen.getByRole('button', { name: /^agents$/i }));
    fireEvent.change(
      screen.getByRole('combobox', { name: /action for agent id/i }),
      { target: { value: 'never' } },
    );
    fireEvent.click(screen.getByRole('button', { name: /remove agent name/i }));

    expect(onChange).toHaveBeenCalledWith(3, { action: 'never' });
    expect(onRemove).toHaveBeenCalledWith(1);
  });

  it('lays out a row as label, id, action and remove, and marks a custom field', () => {
    renderList();

    fireEvent.click(screen.getByRole('button', { name: /^agents$/i }));
    const row = document.querySelector<HTMLElement>(
      '[data-test-subj="fieldPolicyRow"]',
    )!;
    expect(
      Array.from(row.children).map(cell => cell.textContent || cell.tagName),
    ).toEqual(['Agent name', 'wazuh.agent.name', expect.any(String), 'BUTTON']);
    expect(row.querySelector('.wzFieldPolicy__id code')).toHaveTextContent(
      'wazuh.agent.name',
    );

    fireEvent.click(screen.getByRole('button', { name: /^other fields$/i }));
    expect(screen.getByText('Custom field')).toBeInTheDocument();
    expect(screen.getByText('custom.secret')).toBeInTheDocument();
  });

  it('shows an allow-scan field as "Allow"', () => {
    renderList([{ field: 'package.name', action: 'allow-scan' }]);

    fireEvent.click(
      screen.getByRole('button', { name: /^software and registry$/i }),
    );
    expect(
      screen.getByRole('combobox', { name: /action for package name/i }),
    ).toHaveValue('allow');
  });

  it('edits a new row through its text box', () => {
    const { onChange } = renderList([
      { field: '', action: 'anonymize', _isNew: true },
    ]);

    fireEvent.change(screen.getByPlaceholderText(/e\.g\. agent\.name/i), {
      target: { value: 'custom.field' },
    });
    expect(onChange).toHaveBeenCalledWith(0, { field: 'custom.field' });
    // Not typed into yet, so its controls fall back to the plain column names.
    expect(screen.getByRole('combobox', { name: /^action$/i })).toBeVisible();
  });

  it('offers "Add field" on an empty policy', () => {
    const { onAdd } = renderList([]);

    expect(screen.getByText(/no fields configured yet/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /add field/i }));
    expect(onAdd).toHaveBeenCalled();
  });
});
