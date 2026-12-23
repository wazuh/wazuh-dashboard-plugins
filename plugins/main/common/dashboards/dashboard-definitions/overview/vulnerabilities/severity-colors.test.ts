import fs from 'fs';
import path from 'path';

const MISSING_SEVERITY = 'Under evaluation';

const getColors = (definition: string, id: string) => {
  const visualization = fs
    .readFileSync(path.resolve(__dirname, definition), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map(line => JSON.parse(line))
    .find(object => object.id === id);

  return JSON.parse(visualization.attributes.uiStateJSON).vis.colors;
};

describe('vulnerability severity chart colors', () => {
  it('gives a missing severity the same color in every severity chart', () => {
    const inventory = getColors(
      'inventory/vulnerabilities-inventory-dashboard-tab.ndjson',
      'vulnerability-detection-inventory-vulnerability.severity',
    );
    const byYear = getColors(
      'overview/vulnerabilities-overview-dashboard-tab.ndjson',
      'vulnerabilities_by_year_of_publication',
    );

    expect(inventory[MISSING_SEVERITY]).toBeDefined();
    expect(byYear[MISSING_SEVERITY]).toBe(inventory[MISSING_SEVERITY]);
  });
});
