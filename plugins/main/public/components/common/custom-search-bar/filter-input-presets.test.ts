import {
  buildFilterInputClause,
  FilterInputPreset,
  getFilterInputAlias,
  getFilterInputOption,
  getFilterInputParam,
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
