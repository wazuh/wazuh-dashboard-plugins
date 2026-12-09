import { i18n } from '@osd/i18n';
import { isEqual } from 'lodash';
import type { Filter } from '../../../../../../src/plugins/data/common';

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
 * Build the query of the filter of a quick filter input: any of the clauses of the options.
 * @param options selected options, either one preset or the typed values
 * @param presets presets of the filter input
 */
export const buildFilterInputQuery = (
  options: FilterInputOption[],
  presets?: FilterInputPreset[],
) => ({
  bool: {
    // eslint-disable-next-line camelcase -- OpenSearch query DSL clause
    minimum_should_match: 1,
    should: options.map(option => buildFilterInputClause(option, presets)),
  },
});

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

/** Field and presets of a quick filter input. */
export interface FilterInputDefinition {
  key: string;
  presets?: FilterInputPreset[];
}

/**
 * Find the input and preset that added a filter. A preset filter is a custom filter, recognized by
 * its query: the filter editor of the platform rebuilds the meta of a custom filter when it is
 * edited, so any property stored there would be lost.
 */
const findFilterInputPreset = (
  filter: Filter,
  inputs: FilterInputDefinition[],
): { field: string; id: string } | undefined => {
  if (filter.meta?.type !== 'custom') {
    return undefined;
  }

  for (const { key: field, presets = [] } of inputs) {
    const preset = presets.find(({ id, label }) =>
      isEqual(
        filter.query,
        buildFilterInputQuery([{ label, value: field, presetId: id }], presets),
      ),
    );
    if (preset) {
      return { field, id: preset.id };
    }
  }

  return undefined;
};

/**
 * Build the meta properties that identify a filter of a quick filter input: a custom filter for a
 * preset, a phrases filter with the stored params otherwise.
 * @param options selected options, either one preset or the typed values
 * @param query query of the filter
 */
export const buildFilterInputMeta = (
  options: FilterInputOption[],
  query: Record<string, unknown>,
) => {
  const field = options[0].value;
  const isPreset = options.length === 1 && Boolean(options[0].presetId);

  if (isPreset) {
    return { key: 'query', type: 'custom', value: JSON.stringify(query) };
  }

  const params = options.map(getFilterInputParam);
  return { key: field, type: 'phrases', params, value: params.join(',') };
};

/**
 * Get the field of the filter input that added a filter.
 * @param filter filter to check
 * @param inputs filter inputs
 */
export const getFilterInputField = (
  filter: Filter,
  inputs: FilterInputDefinition[],
): string | undefined =>
  findFilterInputPreset(filter, inputs)?.field ?? filter.meta?.key;

/**
 * Get the values to show as selected in a quick filter input: the preset id for a preset, the
 * phrases params otherwise. Undefined when the filter does not come from one of the inputs, or
 * when it is negated or disabled, as the input cannot show it.
 * @param filter filter to check
 * @param inputs filter inputs
 */
export const getFilterInputParams = (
  filter: Filter,
  inputs: FilterInputDefinition[],
): string[] | undefined => {
  if (filter.meta?.negate || filter.meta?.disabled) {
    return undefined;
  }

  const preset = findFilterInputPreset(filter, inputs);
  if (preset) {
    return [preset.id];
  }

  const field = filter.meta?.key;
  if (!field || !inputs.some(input => input.key === field)) {
    return undefined;
  }

  return filter.meta.type === 'phrases' ? filter.meta.params : undefined;
};
