import managedFilters from './managed-filters';
import { LISTENING_ADDRESS_PRESETS } from './listening-address-presets';

const terms = (...addresses: string[]) =>
  addresses.map(address => ({ term: { 'source.ip': address } }));

describe('IT Hygiene listeners managed filters', () => {
  const sourceIpFilter = managedFilters.find(({ key }) => key === 'source.ip');

  it('filters by source IP with typed values and presets', () => {
    expect(sourceIpFilter).toMatchObject({
      type: 'multiSelectInput',
      placeholder: 'Source IP',
      presets: LISTENING_ADDRESS_PRESETS,
      presetsTitle: 'Scope',
    });
  });

  it.each([
    '0.0.0.0',
    '::',
    '127.0.0.1',
    '::1',
    'fe80::1',
    '2001:DB8::1',
    '::ffff:127.0.0.1',
  ])('accepts the address %s', value => {
    expect(sourceIpFilter?.validate?.(value)).toBeUndefined();
  });

  it.each([
    'any',
    'abc',
    'cafe',
    '10.0.0.',
    '1.2',
    ':::',
    '10.0.0.1/8',
    'localhost',
  ])('rejects %s', value => {
    expect(sourceIpFilter?.validate?.(value)).toBe(
      'Enter an IPv4 or IPv6 address',
    );
  });
});

describe('Listening address presets', () => {
  const presetsById = Object.fromEntries(
    LISTENING_ADDRESS_PRESETS.map(preset => [preset.id, preset]),
  );

  it('offers any network, specific address and local only', () => {
    expect(LISTENING_ADDRESS_PRESETS.map(({ label }) => label)).toEqual([
      'Any network',
      'Specific address',
      'Local only',
    ]);
  });

  it('shows the addresses each preset matches and explains it', () => {
    expect(
      LISTENING_ADDRESS_PRESETS.map(({ values, description }) => ({
        values,
        hasDescription: Boolean(description),
      })),
    ).toEqual([
      { values: '0.0.0.0, ::', hasDescription: true },
      { values: 'Any other address', hasDescription: true },
      { values: '127.0.0.0/8, ::1', hasDescription: true },
    ]);
  });

  it('matches the wildcard addresses for any network', () => {
    expect(presetsById['any-network'].query).toEqual({
      bool: { should: terms('0.0.0.0', '::') },
    });
  });

  it('matches the loopback addresses for local only', () => {
    expect(presetsById['local-only'].query).toEqual({
      bool: { should: terms('127.0.0.0/8', '::1') },
    });
  });

  it('matches any other address for specific address', () => {
    expect(presetsById['specific-address'].query).toEqual({
      bool: {
        filter: [{ exists: { field: 'source.ip' } }],
        // eslint-disable-next-line camelcase -- OpenSearch query DSL clause
        must_not: terms('0.0.0.0', '::', '127.0.0.0/8', '::1'),
      },
    });
  });
});
