/*
 * Wazuh app - React component Multi-select
 * Copyright (C) 2015-202 Wazuh, Inc.
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * Find more information about this on the LICENSE file.
 */

import { i18n } from '@osd/i18n';
import React, { useEffect, useState } from 'react';
import {
  EuiFieldSearch,
  EuiFilterButton,
  EuiFilterGroup,
  EuiFilterSelectItem,
  EuiFormRow,
  EuiPopover,
  EuiPopoverTitle,
  FilterChecked,
  EuiButtonIcon,
  EuiToolTip,
  EuiTitle,
  EuiText,
} from '@elastic/eui';
import { IndexPattern } from 'src/plugins/data/public';
import _ from 'lodash';
import { BoolFilter } from '../../hooks/use-value-suggestion';
import { useForm } from '../../form/hooks';
import { FilterInputPreset } from '../filter-input-presets';
import './multi-select-input.scss';

const Switch = {
  ON: 'on',
  OFF: 'off',
} as const;

type SwitchType = (typeof Switch)[keyof typeof Switch];

interface Item {
  key: string | number;
  label: string;
  value: string;
  checked: SwitchType;
  presetId?: string;
}

interface MultiSelectProps {
  item: {
    key: string;
    placeholder: string;
    filterByKey?: boolean;
    validate?: (value: string) => string | undefined;
    /** Predefined options, always listed before the typed values. */
    presets?: FilterInputPreset[];
    /** Title of the section of the presets. No title when it is not set. */
    presetsTitle?: string;
  };
  onChange: (selectedOptions: Item[], id: string) => void;
  selectedOptions: Item[];
  onRemove: (id: string) => void;
  isDisabled?: boolean;
  filterDrillDownValue?: BoolFilter;
  indexPattern: IndexPattern;
}

/* This component create a multiselect whose values should be types in the search input, and remove
clicking in he selected items

*/
export const MultiSelectInput: React.FC<MultiSelectProps> = ({
  item,
  onChange,
  selectedOptions,
  onRemove,
  isDisabled,
}) => {
  const [isPopoverOpen, setIsPopoverOpen] = useState<boolean>(false);
  const form = useForm({
    query: {
      type: 'text',
      initialValue: '',
      validate: item.validate,
    },
  });
  const [items, setItems] = useState<Item[]>([]);
  const [activeFilters, setActiveFilters] = useState<number>(0);

  const orderByLabel = items => {
    return _.orderBy(items, 'label', 'asc');
  };

  const orderByChecked = items => {
    return _.orderBy(items, 'checked', 'desc');
  };

  const setSelectedKey = (
    item: Pick<Item, 'label'> & Partial<Pick<Item, 'key'>>,
  ) => {
    const label = item.label.match(/\[.+?\]/g);
    if (label) {
      return parseInt(label[0].substring(1, label[0].length - 1));
    }
    // A typed or restored value is its own key
    return item.key ?? item.label;
  };

  const buildQueryItem = (query: string) => ({
    key: setSelectedKey({ label: query }),
    label: query,
    value: item.key,
    filterByKey: item.filterByKey,
    checked: Switch.ON,
  });

  const buildSelectedOptions = options => {
    const result = options.map(item => ({
      ...item,
      checked: options.find(element => element.label === item.label)
        ? (Switch.ON as FilterChecked)
        : (Switch.OFF as FilterChecked),
      key: setSelectedKey(item),
    }));

    return orderByChecked(orderByLabel(result));
  };

  useEffect(() => {
    setItems(buildSelectedOptions(selectedOptions));
    setActiveFilters(selectedOptions.length);
  }, [selectedOptions]);

  const updateFilters = (id: string) => {
    const selectedItems = items.filter(item => item.checked === Switch.ON);
    setActiveFilters(selectedItems.length);
    if (selectedItems.length) {
      onChange(selectedItems, id);
    } else {
      onRemove(item.key);
    }
  };

  const toggleFilter = (item: Item) => {
    items.map(item => (item.key = setSelectedKey(item)));
    item.checked = item.checked === Switch.ON ? Switch.OFF : Switch.ON;
    item.key = setSelectedKey(item);
    updateFilters(item.value);
  };

  /* Presets are exclusive: one preset at a time, and it replaces the typed values. Typed values
  are inclusive: several of them can be selected, and adding one replaces the preset. */
  const selectedPresetId = selectedOptions.find(
    option => option.presetId,
  )?.presetId;
  const typedOptions = selectedOptions.filter(option => !option.presetId);

  const updatePresetsSelection = (newSelectedOptions: Item[]) => {
    setActiveFilters(newSelectedOptions.length);
    if (newSelectedOptions.length) {
      onChange(newSelectedOptions, item.key);
    } else {
      onRemove(item.key);
    }
  };

  const selectPreset = (preset: FilterInputPreset) =>
    updatePresetsSelection(
      preset.id === selectedPresetId
        ? []
        : [
            {
              key: preset.id,
              label: preset.label,
              value: item.key,
              presetId: preset.id,
              checked: Switch.ON,
            },
          ],
    );

  const unselectTypedOption = (typedOption: Item) =>
    updatePresetsSelection(
      typedOptions.filter(option => option.label !== typedOption.label),
    );

  const onSearchInput = value => {
    // Ignore if there is no value, repeated values, or error in the input
    if (
      !value ||
      (!item.presets && items.some(({ label }) => label === value)) ||
      form.fields.query.error
    ) {
      return;
    }

    if (item.presets) {
      if (!typedOptions.some(({ label }) => label === value)) {
        updatePresetsSelection([...typedOptions, buildQueryItem(value)]);
      }
    } else {
      onChange([...items, buildQueryItem(value)], item.key);
    }
    form.fields.query.onChange({ target: { value: '' } });
  };

  const onButtonClick = () => {
    setIsPopoverOpen(!isPopoverOpen);
  };

  const closePopover = () => {
    setIsPopoverOpen(false);
    form.fields.query.onChange({ target: { value: '' } });
  };

  const button = (
    <EuiFilterButton
      iconType='arrowDown'
      onClick={onButtonClick}
      isSelected={isPopoverOpen}
      numFilters={selectedOptions.length}
      hasActiveFilters={activeFilters > 0}
      numActiveFilters={activeFilters}
      isDisabled={isDisabled}
      size='s'
      aria-label={i18n.translate(
        'wazuh.common.customSearchBar.filterButtonAriaLabel',
        {
          defaultMessage: '{filterName} filter, {selected} selected',
          values: { filterName: item.placeholder, selected: activeFilters },
        },
      )}
    >
      {item.placeholder}
    </EuiFilterButton>
  );

  const isInvalid = Boolean(form.fields.query.error);

  return (
    <EuiFilterGroup data-test-subj={`multiSelect-${item.key}`}>
      <EuiPopover
        id={`popoverMultiSelect-${item.key}`}
        ownFocus
        button={button}
        isOpen={isPopoverOpen}
        closePopover={closePopover}
        panelPaddingSize='none'
      >
        {item.presets ? (
          <div className='euiFilterSelect__items'>
            {item.presetsTitle ? (
              <EuiTitle size='xxxs' className='wz-filter-select-section-title'>
                <h4>{item.presetsTitle}</h4>
              </EuiTitle>
            ) : null}
            {item.presets.map(preset => {
              const presetItem = (
                <EuiFilterSelectItem
                  className='wz-filter-select-item-multiline'
                  data-test-subj={`multiSelect-preset-${preset.id}`}
                  checked={
                    preset.id === selectedPresetId ? Switch.ON : undefined
                  }
                  onClick={() => selectPreset(preset)}
                  showIcons
                >
                  <span>{preset.label}</span>
                  {preset.values ? (
                    <EuiText size='xs' color='subdued'>
                      {preset.values}
                    </EuiText>
                  ) : null}
                </EuiFilterSelectItem>
              );

              return preset.description ? (
                <EuiToolTip
                  key={preset.id}
                  content={preset.description}
                  position='right'
                  display='block'
                >
                  {presetItem}
                </EuiToolTip>
              ) : (
                <React.Fragment key={preset.id}>{presetItem}</React.Fragment>
              );
            })}
            <EuiTitle size='xxxs' className='wz-filter-select-section-title'>
              <h4>
                {i18n.translate(
                  'wazuh.common.customSearchBar.valuesSectionTitle',
                  { defaultMessage: 'Values' },
                )}
              </h4>
            </EuiTitle>
          </div>
        ) : null}
        <EuiPopoverTitle>
          <EuiFormRow
            fullWidth
            isInvalid={isInvalid}
            error={form.fields.query.error}
          >
            <>
              <div style={{ display: 'flex' }}>
                <EuiFieldSearch
                  onChange={form.fields.query.onChange}
                  onSearch={onSearchInput}
                  value={form.fields.query.value}
                  isInvalid={isInvalid}
                  isClearable={true}
                  append={
                    <EuiToolTip
                      content={i18n.translate(
                        'wazuh.common.customSearchBar.addFilterTooltip',
                        { defaultMessage: 'Add filter' },
                      )}
                    >
                      <EuiButtonIcon
                        iconType='plusInCircle'
                        color='primary'
                        className='EuiButtonIcon'
                        isDisabled={isInvalid}
                        onClick={() => {
                          onSearchInput(form.fields.query.value);
                        }}
                      />
                    </EuiToolTip>
                  }
                />
              </div>
            </>
          </EuiFormRow>
        </EuiPopoverTitle>
        <div className='euiFilterSelect__items'>
          {item.presets
            ? typedOptions.map(typedOption => (
                <EuiFilterSelectItem
                  checked={Switch.ON}
                  key={typedOption.label}
                  onClick={() => unselectTypedOption(typedOption)}
                  showIcons
                >
                  {typedOption.label}
                </EuiFilterSelectItem>
              ))
            : items.map(item => (
                <EuiFilterSelectItem
                  checked={item.checked}
                  key={item.key}
                  onClick={() => toggleFilter(item)}
                  showIcons={item.checked === Switch.ON}
                >
                  {item.label}
                </EuiFilterSelectItem>
              ))}
        </div>
      </EuiPopover>
    </EuiFilterGroup>
  );
};
