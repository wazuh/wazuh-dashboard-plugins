import type { Filter } from '../../../../../../src/plugins/data/common';
import {
  buildFilterInputClause,
  buildFilterInputMeta,
  buildFilterInputQuery,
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

describe('buildFilterInputQuery', () => {
  it('matches any of the clauses of the options', () => {
    expect(
      buildFilterInputQuery(
        [
          { label: '10.0.0.1', value: 'source.ip' },
          { label: '::1', value: 'source.ip' },
        ],
        presets,
      ),
    ).toEqual({
      bool: {
        // eslint-disable-next-line camelcase -- OpenSearch query DSL clause
        minimum_should_match: 1,
        should: [
          // eslint-disable-next-line camelcase -- OpenSearch query DSL clause
          { match_phrase: { 'source.ip': { query: '10.0.0.1' } } },
          // eslint-disable-next-line camelcase -- OpenSearch query DSL clause
          { match_phrase: { 'source.ip': { query: '::1' } } },
        ],
      },
    });
  });
});

describe('buildFilterInputMeta', () => {
  const query = { bool: { should: [presets[0].query] } };

  it('builds a custom filter for a preset', () => {
    expect(
      buildFilterInputMeta(
        [{ label: 'Any network', value: 'source.ip', presetId: 'any-network' }],
        query,
      ),
    ).toEqual({ key: 'query', type: 'custom', value: JSON.stringify(query) });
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
  const inputs = [{ key: 'source.ip', presets }, { key: 'source.port' }];
  const filter = (meta: Record<string, unknown>, query = {}) =>
    ({ meta, query } as unknown as Filter);
  const presetQuery = buildFilterInputQuery(
    [{ label: 'Any network', value: 'source.ip', presetId: 'any-network' }],
    presets,
  );

  it('reads a preset filter after the filter manager maps it as custom', () => {
    const presetFilter = filter(
      { key: 'query', type: 'custom', params: undefined },
      presetQuery,
    );

    expect(getFilterInputField(presetFilter, inputs)).toBe('source.ip');
    expect(getFilterInputParams(presetFilter, inputs)).toEqual(['any-network']);
  });

  it('reads a preset filter after it is edited, as the editor rebuilds its meta', () => {
    const editedFilter = filter(
      {
        index: 'wazuh-states-inventory-ports*',
        type: 'custom',
        disabled: false,
        negate: false,
        alias: 'Source IP: Any network',
      },
      JSON.parse(JSON.stringify(presetQuery)),
    );

    expect(getFilterInputField(editedFilter, inputs)).toBe('source.ip');
    expect(getFilterInputParams(editedFilter, inputs)).toEqual(['any-network']);
  });

  it('ignores a custom filter whose query is not a preset', () => {
    const customFilter = filter(
      { key: 'query', type: 'custom' },
      { bool: { should: [{ term: { 'source.ip': '10.0.0.1' } }] } },
    );

    expect(getFilterInputField(customFilter, inputs)).toBe('query');
    expect(getFilterInputParams(customFilter, inputs)).toBeUndefined();
  });

  it('reads the params of a typed values filter', () => {
    const phrasesFilter = filter({
      key: 'source.ip',
      type: 'phrases',
      params: ['10.0.0.1'],
    });

    expect(getFilterInputField(phrasesFilter, inputs)).toBe('source.ip');
    expect(getFilterInputParams(phrasesFilter, inputs)).toEqual(['10.0.0.1']);
  });

  it('does not restore negated or disabled filters as selected', () => {
    const meta = { key: 'source.ip', type: 'phrases', params: ['10.0.0.1'] };
    const presetMeta = { key: 'query', type: 'custom' };

    expect(
      getFilterInputParams(filter({ ...meta, negate: true }), inputs),
    ).toBeUndefined();
    expect(
      getFilterInputParams(filter({ ...meta, disabled: true }), inputs),
    ).toBeUndefined();
    expect(
      getFilterInputParams(
        filter({ ...presetMeta, negate: true }, presetQuery),
        inputs,
      ),
    ).toBeUndefined();
    expect(
      getFilterInputParams(
        filter({ ...presetMeta, disabled: true }, presetQuery),
        inputs,
      ),
    ).toBeUndefined();
    // They are still filters of the input, so selecting a value replaces them
    expect(
      getFilterInputField(
        filter({ ...presetMeta, negate: true }, presetQuery),
        inputs,
      ),
    ).toBe('source.ip');
  });

  it('ignores the filters of other fields or types', () => {
    expect(
      getFilterInputParams(
        filter({ key: 'process.pid', type: 'phrases', params: ['1'] }),
        inputs,
      ),
    ).toBeUndefined();
    expect(
      getFilterInputParams(
        filter({ key: 'query', type: 'query_string', params: undefined }),
        inputs,
      ),
    ).toBeUndefined();
    expect(
      getFilterInputParams(
        filter({ key: 'source.ip', type: 'phrase', params: { query: 'x' } }),
        inputs,
      ),
    ).toBeUndefined();
  });
});
