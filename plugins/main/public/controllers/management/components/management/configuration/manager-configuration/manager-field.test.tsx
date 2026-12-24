import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ManagerField } from './manager-field';
import type { ManagerField as Field } from './use-manager-configuration';
import { getManagerOption } from '../utils/manager-schema';

const onChange = jest.fn();
const onReset = jest.fn();

const renderField = (name: string, field: Partial<Field> = {}, props = {}) =>
  render(
    <ManagerField
      label='Setting'
      field={{
        option: getManagerOption(name.split('.')),
        value: undefined,
        savedValue: undefined,
        defaultValue: undefined,
        isChanged: false,
        ...field,
      }}
      isDisabled={false}
      onChange={onChange}
      onReset={onReset}
      {...props}
    />,
  );

describe('ManagerField', () => {
  beforeEach(() => jest.clearAllMocks());

  it('explains the setting with the description of the schema', () => {
    const { container } = renderField('auth.port');
    expect(
      container.querySelector('[data-euiicon-type="iInCircle"]'),
    ).toBeInTheDocument();
  });

  it('says what applies when the setting is not in the file', () => {
    const { rerender } = renderField('auth.port', { defaultValue: 1515 });
    expect(
      screen.getByText('Not set in the file. Default: 1515'),
    ).toBeInTheDocument();
    expect(screen.getByRole('textbox')).toHaveValue('');

    rerender(<></>);
    renderField('indexer.ssl.key');
    expect(screen.getByText('Not set in the file')).toBeInTheDocument();
  });

  it('writes numbers as numbers, and nothing for an empty text', () => {
    renderField('auth.port', { value: 1515, savedValue: 1515 });
    const input = screen.getByRole('textbox');

    fireEvent.change(input, { target: { value: '1516' } });
    fireEvent.change(input, { target: { value: '' } });

    expect(onChange.mock.calls).toEqual([[1516], [undefined]]);
  });

  it('turns an inverted option on by writing false', () => {
    renderField('auth.disabled', { value: true }, { isInverted: true });
    expect(screen.getByRole('switch')).not.toBeChecked();

    fireEvent.click(screen.getByRole('switch'));

    expect(onChange).toHaveBeenCalledWith(false);
  });

  it('offers the choices of the schema', () => {
    renderField('cluster.node_type', { value: 'master' });
    fireEvent.change(screen.getByRole('combobox'), {
      target: { value: 'worker' },
    });
    expect(onChange).toHaveBeenCalledWith('worker');
  });

  it('adds and removes the values that can be combined', () => {
    renderField('logging.log_format', { value: ['plain'] });

    fireEvent.click(screen.getByLabelText('json'));
    fireEvent.click(screen.getByLabelText('plain'));

    expect(onChange.mock.calls).toEqual([[['plain', 'json']], [[]]]);
  });

  it('edits, adds and removes the items of a list', () => {
    renderField('indexer.hosts', {
      value: ['https://a:9200', 'https://b:9200'],
    });

    fireEvent.change(screen.getByLabelText('Setting, item 2'), {
      target: { value: 'https://c:9200' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add value' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'Remove item 1 of Setting' }),
    );

    expect(onChange.mock.calls).toEqual([
      [['https://a:9200', 'https://c:9200']],
      [['https://a:9200', 'https://b:9200', '']],
      [['https://b:9200']],
    ]);
  });

  it('takes the option out of the file with its last item', () => {
    renderField('indexer.hosts', { value: ['https://a:9200'] });
    fireEvent.click(
      screen.getByRole('button', { name: 'Remove item 1 of Setting' }),
    );
    expect(onChange).toHaveBeenCalledWith(undefined);
  });

  it('can be reset only when it has a change', () => {
    const { rerender } = renderField('auth.port', { value: 1515 });
    expect(
      screen.queryByRole('button', { name: 'Reset Setting' }),
    ).not.toBeInTheDocument();

    rerender(<></>);
    renderField('auth.port', {
      value: 1516,
      savedValue: 1515,
      isChanged: true,
    });
    fireEvent.click(screen.getByRole('button', { name: 'Reset Setting' }));
    expect(onReset).toHaveBeenCalledTimes(1);
  });
});
