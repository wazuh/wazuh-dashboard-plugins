import fs from 'fs';
import path from 'path';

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

const ANY_NETWORK = 'source.ip: 0.0.0.0 or source.ip: "::"';
const LOCAL_ONLY = 'source.ip: 127.0.0.0/8 or source.ip: "::1"';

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
          query: `source.ip: * and not (${ANY_NETWORK} or ${LOCAL_ONLY})`,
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
