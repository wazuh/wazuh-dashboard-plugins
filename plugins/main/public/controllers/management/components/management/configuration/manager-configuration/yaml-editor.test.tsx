import React from 'react';
import { render } from '@testing-library/react';
import { YamlEditor } from './yaml-editor';

const createEditor = (isReadOnly: boolean) => (
  <YamlEditor
    node='node01'
    value='auth: {}'
    issue={false}
    isReadOnly={isReadOnly}
    onChange={jest.fn()}
  />
);

/** The editor itself, as it is what decides whether the text can be edited. */
const isEditorReadOnly = () =>
  document
    .querySelector<
      HTMLElement & { env: { editor: { getReadOnly: () => boolean } } }
    >('.ace_editor')
    ?.env.editor.getReadOnly();

describe('YamlEditor', () => {
  it('can be edited again after being read-only, as it is while saving', () => {
    const { rerender } = render(createEditor(false));
    expect(isEditorReadOnly()).toBe(false);

    rerender(createEditor(true));
    expect(isEditorReadOnly()).toBe(true);

    rerender(createEditor(false));
    expect(isEditorReadOnly()).toBe(false);
  });

  it('can be edited once the permissions that allow it are known', () => {
    const { rerender } = render(createEditor(true));
    expect(isEditorReadOnly()).toBe(true);

    rerender(createEditor(false));
    expect(isEditorReadOnly()).toBe(false);
  });
});
