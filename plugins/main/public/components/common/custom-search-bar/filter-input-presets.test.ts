import type { Filter } from '../../../../../../src/plugins/data/common';
import {
  buildFilterInputClause,
  buildFilterInputMeta,
  FilterInputPreset,
  getFilterInputAlias,
  getFilterInputField,
  getFilterInputOption,
  getFilterInputParam,
  getFilterInputParams,
} from './filter-input-presets';

const presets: FilterInputPreset[] = [
  {
    id: 'any-network',
    label: 'Any network',
    query: { bool: { should: [{ term: { 'source.ip': '0.0.0.0' } }] } },
  },
];

describe('getFilterInputParam', () => {
  it('stores the preset id for a preset', () => {
    expect(
      getFilterInputParam({
        label: 'Any network',
        value: 'source.ip',
        presetId: 'any-network',
      }),
    ).toBe('any-network');
  });

  it('stores the label for a typed value', () => {
    expect(getFilterInputParam({ label: '10.0.0.1', value: 'source.ip' })).toBe(
      '10.0.0.1',
    );
  });

  it('stores the key when the input filters by key', () => {
    expect(
      getFilterInputParam({
        label: 'Regular',
        value: 'data.office365.UserType',
        key: 0,
        filterByKey: true,
      }),
    ).toBe('0');
  });
});

describe('buildFilterInputClause', () => {
  it('uses the preset query for a preset', () => {
    expect(
      buildFilterInputClause(
        { label: 'Any network', value: 'source.ip', presetId: 'any-network' },
        presets,
      ),
    ).toEqual(presets[0].query);
  });

  it('matches the typed value', () => {
    expect(
      buildFilterInputClause(
        { label: '10.0.0.1', value: 'source.ip' },
        presets,
      ),
      // eslint-disable-next-line camelcase -- OpenSearch query DSL clause
    ).toEqual({ match_phrase: { 'source.ip': { query: '10.0.0.1' } } });
  });

  it('matches the key when the input filters by key', () => {
    expect(
      buildFilterInputClause({
        label: 'Regular',
        value: 'data.office365.UserType',
        key: 0,
        filterByKey: true,
      }),
      // eslint-disable-next-line camelcase -- OpenSearch query DSL clause
    ).toEqual({ match_phrase: { 'data.office365.UserType': { query: 0 } } });
  });
});

describe('getFilterInputOption', () => {
  it('restores a preset from its id', () => {
    expect(getFilterInputOption('any-network', 'source.ip', presets)).toEqual({
      label: 'Any network',
      value: 'source.ip',
      key: 'any-network',
      presetId: 'any-network',
    });
  });

  it('restores a typed value', () => {
    expect(getFilterInputOption('10.0.0.1', 'source.ip', presets)).toEqual({
      label: '10.0.0.1',
      value: 'source.ip',
      key: '10.0.0.1',
    });
  });
});

describe('getFilterInputAlias', () => {
  const presetsWithValues: FilterInputPreset[] = [
    { ...presets[0], values: '0.0.0.0, ::' },
  ];

  it('names a preset with the values it matches', () => {
    expect(
      getFilterInputAlias(
        'Source IP',
        [{ label: 'Any network', value: 'source.ip', presetId: 'any-network' }],
        presetsWithValues,
      ),
    ).toBe('Source IP: Any network (0.0.0.0, ::)');
  });

  it('lists the typed values', () => {
    expect(
      getFilterInputAlias(
        'Source IP',
        [
          { label: '10.0.0.1', value: 'source.ip' },
          { label: '10.0.0.2', value: 'source.ip' },
        ],
        presetsWithValues,
      ),
    ).toBe('Source IP: 10.0.0.1, 10.0.0.2');
  });
});

describe('buildFilterInputMeta', () => {
  const query = { bool: { should: [presets[0].query] } };

  it('builds a custom filter that keeps the preset for a preset', () => {
    expect(
      buildFilterInputMeta(
        [{ label: 'Any network', value: 'source.ip', presetId: 'any-network' }],
        query,
      ),
    ).toEqual({
      key: 'query',
      type: 'custom',
      value: JSON.stringify(query),
      filterInputPreset: { field: 'source.ip', id: 'any-network' },
    });
  });

  it('builds a phrases filter for typed values', () => {
    expect(
      buildFilterInputMeta(
        [
          { label: '10.0.0.1', value: 'source.ip' },
          { label: '::1', value: 'source.ip' },
        ],
        query,
      ),
    ).toEqual({
      key: 'source.ip',
      type: 'phrases',
      params: ['10.0.0.1', '::1'],
      value: '10.0.0.1,::1',
    });
  });
});

describe('getFilterInputField and getFilterInputParams', () => {
  const fields = ['source.ip', 'source.port'];
  const filter = (meta: Record<string, unknown>) =>
    ({ meta, query: {} } as unknown as Filter);

  it('reads a preset filter after the filter manager maps it as custom', () => {
    const presetFilter = filter({
      key: 'query',
      type: 'custom',
      params: undefined,
      filterInputPreset: { field: 'source.ip', id: 'any-network' },
    });

    expect(getFilterInputField(presetFilter)).toBe('source.ip');
    expect(getFilterInputParams(presetFilter, fields)).toEqual(['any-network']);
  });

  it('reads the params of a typed values filter', () => {
    const phrasesFilter = filter({
      key: 'source.ip',
      type: 'phrases',
      params: ['10.0.0.1'],
    });

    expect(getFilterInputField(phrasesFilter)).toBe('source.ip');
    expect(getFilterInputParams(phrasesFilter, fields)).toEqual(['10.0.0.1']);
  });

  it('ignores the filters of other fields or types', () => {
    expect(
      getFilterInputParams(
        filter({ key: 'process.pid', type: 'phrases', params: ['1'] }),
        fields,
      ),
    ).toBeUndefined();
    expect(
      getFilterInputParams(
        filter({ key: 'query', type: 'query_string', params: undefined }),
        fields,
      ),
    ).toBeUndefined();
    expect(
      getFilterInputParams(
        filter({ key: 'source.ip', type: 'phrase', params: { query: 'x' } }),
        fields,
      ),
    ).toBeUndefined();
  });
});
