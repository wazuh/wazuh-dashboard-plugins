import { i18n } from '@osd/i18n';

/**
 * A predefined option of a quick filter input. Selecting it adds its own query instead of a
 * match on the typed value. For instance, "Any network" for the listening address.
 */
export interface FilterInputPreset {
  /** Stored in the filter params to restore the selection. */
  id: string;
  /** Shown in the filter popover and in the filter pill. */
  label: string;
  /** Query clause added to the filter when the preset is selected. */
  query: Record<string, unknown>;
  /** Short list of the values the preset matches, shown under the label and in the pill. */
  values?: string;
  /** Explanation of the preset, shown as a tooltip. */
  description?: string;
}

/** Selected option of a quick filter input. */
export interface FilterInputOption {
  label: string;
  /** Field of the filter input. */
  value: string;
  key?: string | number;
  filterByKey?: boolean;
  /** Set when the option is a preset of the filter input. */
  presetId?: string;
}

const findPreset = (presets: FilterInputPreset[] | undefined, id?: string) =>
  id === undefined ? undefined : presets?.find(preset => preset.id === id);

/**
 * Get the value stored in the filter params for an option: the preset id for a preset, the key
 * when the input filters by key, the label otherwise.
 */
export const getFilterInputParam = (option: FilterInputOption) => {
  if (option.presetId) {
    return option.presetId;
  }
  return option.filterByKey ? String(option.key) : option.label;
};

/**
 * Build the query clause of an option: the preset query, or a match on the option value.
 */
export const buildFilterInputClause = (
  option: FilterInputOption,
  presets?: FilterInputPreset[],
) => {
  const preset = findPreset(presets, option.presetId);

  if (preset) {
    return preset.query;
  }

  return {
    // eslint-disable-next-line camelcase -- OpenSearch query DSL clause
    match_phrase: {
      [option.value]: {
        query: option.filterByKey ? option.key : option.label,
      },
    },
  };
};

/**
 * Restore the option of a value stored in the filter params.
 * @param param value stored in the filter params
 * @param field field of the filter input
 * @param presets presets of the filter input
 */
export const getFilterInputOption = (
  param: string,
  field: string,
  presets?: FilterInputPreset[],
): FilterInputOption => {
  const preset = findPreset(presets, param);

  return preset
    ? { label: preset.label, value: field, key: preset.id, presetId: preset.id }
    : { label: param, value: field, key: param };
};

/**
 * Get the text of the filter pill of an input with presets: the preset label and the values it
 * matches, or the selected values.
 * @param filterName name of the filter input
 * @param options selected options
 * @param presets presets of the filter input
 */
export const getFilterInputAlias = (
  filterName: string,
  options: FilterInputOption[],
  presets?: FilterInputPreset[],
) => {
  const preset =
    options.length === 1 ? findPreset(presets, options[0].presetId) : undefined;

  if (preset?.values) {
    return i18n.translate(
      'wazuh.common.customSearchBar.presetFilterAliasWithValues',
      {
        defaultMessage: '{filterName}: {preset} ({values})',
        values: { filterName, preset: preset.label, values: preset.values },
      },
    );
  }

  return i18n.translate('wazuh.common.customSearchBar.presetFilterAlias', {
    defaultMessage: '{filterName}: {values}',
    values: {
      filterName,
      values: options.map(option => option.label).join(', '),
    },
  });
};
