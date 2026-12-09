import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { IndexPattern } from 'src/plugins/data/public';
import { MultiSelectInput } from './multi-select-input';

describe('MultiSelectInput', () => {
  it('announces the filter and its selected values', () => {
    render(
      <MultiSelectInput
        item={{ key: 'vulnerability.id', placeholder: 'CVEs' }}
        selectedOptions={[
          {
            key: 0,
            label: 'CVE-2024-0001',
            value: 'vulnerability.id',
            checked: 'on',
          },
        ]}
        onChange={jest.fn()}
        onRemove={jest.fn()}
        indexPattern={{} as IndexPattern}
      />,
    );

    expect(
      screen.getByRole('button', { name: 'CVEs filter, 1 selected' }),
    ).toBeTruthy();
  });

  it('keys a typed value by its text', () => {
    const onChange = jest.fn();
    render(
      <MultiSelectInput
        item={{ key: 'vulnerability.id', placeholder: 'CVEs' }}
        selectedOptions={[]}
        onChange={onChange}
        onRemove={jest.fn()}
        indexPattern={{} as IndexPattern}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /CVEs filter/ }));
    const input = screen.getByRole('searchbox');
    fireEvent.change(input, { target: { value: 'CVE-2024-0002' } });
    fireEvent.keyUp(input, { key: 'Enter' });

    expect(onChange).toHaveBeenCalledWith(
      [expect.objectContaining({ key: 'CVE-2024-0002' })],
      'vulnerability.id',
    );
  });

  describe('with presets', () => {
    const item = {
      key: 'source.ip',
      placeholder: 'Source IP',
      presetsTitle: 'Scope',
      presets: [
        {
          id: 'any-network',
          label: 'Any network',
          values: '0.0.0.0, ::',
          description: 'Listens on all the addresses',
          query: {},
        },
        { id: 'local-only', label: 'Local only', query: {} },
      ],
    };
    const anyNetwork = {
      key: 'any-network',
      label: 'Any network',
      value: 'source.ip',
      presetId: 'any-network',
      checked: 'on' as const,
    };
    const typed = (label: string) => ({
      key: label,
      label,
      value: 'source.ip',
      checked: 'on' as const,
    });

    const renderWithPresets = (
      selectedOptions: React.ComponentProps<
        typeof MultiSelectInput
      >['selectedOptions'] = [],
      props = {},
    ) =>
      render(
        <MultiSelectInput
          item={item}
          selectedOptions={selectedOptions}
          onChange={jest.fn()}
          onRemove={jest.fn()}
          indexPattern={{} as IndexPattern}
          {...props}
        />,
      );

    const openPopover = () =>
      fireEvent.click(screen.getByRole('button', { name: /Source IP filter/ }));

    const typeValue = (value: string) => {
      const input = screen.getByRole('searchbox');
      fireEvent.change(input, { target: { value } });
      fireEvent.keyUp(input, { key: 'Enter' });
    };

    it('lists the presets with the values they match', () => {
      renderWithPresets();
      openPopover();

      expect(screen.getByText('Scope')).toBeTruthy();
      expect(screen.getByText('Any network')).toBeTruthy();
      expect(screen.getByText('0.0.0.0, ::')).toBeTruthy();
      expect(screen.getByText('Local only')).toBeTruthy();
    });

    it('shows no presets title when it is not set', () => {
      renderWithPresets([], { item: { ...item, presetsTitle: undefined } });
      openPopover();

      expect(screen.queryByText('Scope')).toBeNull();
      expect(screen.getByText('Any network')).toBeTruthy();
    });

    it('selects only the clicked preset, dropping the typed values', () => {
      const onChange = jest.fn();
      renderWithPresets([typed('10.0.0.1')], { onChange });
      openPopover();

      fireEvent.click(screen.getByText('Local only'));

      expect(onChange).toHaveBeenCalledWith(
        [
          expect.objectContaining({
            label: 'Local only',
            presetId: 'local-only',
            value: 'source.ip',
          }),
        ],
        'source.ip',
      );
    });

    it('replaces the selected preset with another one', () => {
      const onChange = jest.fn();
      renderWithPresets([anyNetwork], { onChange });
      openPopover();

      fireEvent.click(screen.getByText('Local only'));

      expect(onChange).toHaveBeenCalledWith(
        [expect.objectContaining({ presetId: 'local-only' })],
        'source.ip',
      );
    });

    it('removes the filter when the selected preset is clicked again', () => {
      const onRemove = jest.fn();
      renderWithPresets([anyNetwork], { onRemove });
      openPopover();

      fireEvent.click(screen.getByText('Any network'));

      expect(onRemove).toHaveBeenCalledWith('source.ip');
    });

    it('adds a typed value to the other typed values', () => {
      const onChange = jest.fn();
      renderWithPresets([typed('10.0.0.1')], { onChange });
      openPopover();

      typeValue('10.0.0.2');

      expect(onChange).toHaveBeenCalledWith(
        [
          typed('10.0.0.1'),
          expect.objectContaining({
            key: '10.0.0.2',
            label: '10.0.0.2',
            value: 'source.ip',
          }),
        ],
        'source.ip',
      );
    });

    it('replaces the selected preset with a typed value', () => {
      const onChange = jest.fn();
      renderWithPresets([anyNetwork], { onChange });
      openPopover();

      typeValue('10.0.0.2');

      expect(onChange).toHaveBeenCalledWith(
        [expect.objectContaining({ label: '10.0.0.2' })],
        'source.ip',
      );
    });

    it('unselects a typed value', () => {
      const onChange = jest.fn();
      renderWithPresets([typed('10.0.0.1'), typed('10.0.0.2')], { onChange });
      openPopover();

      fireEvent.click(screen.getByText('10.0.0.1'));

      expect(onChange).toHaveBeenCalledWith([typed('10.0.0.2')], 'source.ip');
    });
  });
});
