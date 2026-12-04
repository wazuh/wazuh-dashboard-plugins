import fs from 'fs';
import path from 'path';
import {
  ANY_NETWORK_ADDRESSES,
  LISTENING_ADDRESS_FIELD,
  LOCAL_ADDRESSES,
} from '../../../../../../../it-hygiene/listening-address-scopes';

const savedObjects = fs
  .readFileSync(
    path.join(
      __dirname,
      'it-hygiene-networks-inventories-services-dashboard-tab.ndjson',
    ),
    'utf8',
  )
  .split(/\r?\n/)
  .filter(line => line.trim())
  .map(line => JSON.parse(line));

const SCOPE_VISUALIZATION_ID = 'it-hygiene-ports-source.ip-scope';

/* The chart repeats in KQL the scopes of the Source IP quick filter presets. IPv6 addresses are
quoted, since KQL reads a colon as the field separator. */
const toKql = (addresses: string[]) =>
  addresses
    .map(address =>
      address.includes(':')
        ? `${LISTENING_ADDRESS_FIELD}: "${address}"`
        : `${LISTENING_ADDRESS_FIELD}: ${address}`,
    )
    .join(' or ');

const ANY_NETWORK = toKql(ANY_NETWORK_ADDRESSES);
const LOCAL_ONLY = toKql(LOCAL_ADDRESSES);

describe('IT Hygiene listeners dashboard', () => {
  it('shows the listening address scope chart', () => {
    const dashboard = savedObjects.find(({ type }) => type === 'dashboard');

    expect(dashboard.references).toContainEqual(
      expect.objectContaining({
        type: 'visualization',
        id: SCOPE_VISUALIZATION_ID,
      }),
    );
  });

  it('groups the listening addresses by scope', () => {
    const visualization = savedObjects.find(
      ({ id }) => id === SCOPE_VISUALIZATION_ID,
    );
    const visState = JSON.parse(visualization.attributes.visState);
    const scopeAggregation = visState.aggs.find(
      ({ type }) => type === 'filters',
    );

    expect(visualization.attributes.title).toBe('Listening address scope');
    // Stacked in one bar, as the transport protocols chart
    expect(visState.params.seriesParams[0].mode).toBe('stacked');
    expect(scopeAggregation.params.filters).toEqual([
      {
        input: { query: ANY_NETWORK, language: 'kuery' },
        label: 'Any network',
      },
      {
        input: {
          query: `${LISTENING_ADDRESS_FIELD}: * and not (${ANY_NETWORK} or ${LOCAL_ONLY})`,
          language: 'kuery',
        },
        label: 'Specific address',
      },
      {
        input: { query: LOCAL_ONLY, language: 'kuery' },
        label: 'Local only',
      },
    ]);
  });
});
