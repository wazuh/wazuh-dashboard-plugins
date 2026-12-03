import fs from 'fs';
import path from 'path';
import {
  UNDER_EVALUATION_SEVERITY_LABEL,
  vulnerabilitySeverityFieldFormats,
} from './severity-field-format';

const DEFINITIONS = path.resolve(
  __dirname,
  '../../../../../common/dashboards/dashboard-definitions/overview/vulnerabilities',
);

const getColors = (definition: string, id: string) => {
  const visualization = fs
    .readFileSync(path.resolve(DEFINITIONS, definition), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map(line => JSON.parse(line))
    .find(object => object.id === id);

  return JSON.parse(visualization.attributes.uiStateJSON).vis.colors;
};

describe('vulnerabilitySeverityFieldFormats', () => {
  const { type: FormatType, params } =
    vulnerabilitySeverityFieldFormats['vulnerability.severity'];
  const format = new FormatType(params, () => undefined);

  it('names the severity of a CVE under evaluation', () => {
    expect(format.convert('-')).toBe(UNDER_EVALUATION_SEVERITY_LABEL);
  });

  it.each(['Critical', 'High', 'Medium', 'Low', 'None'])(
    'keeps the %s severity as it is',
    severity => {
      expect(format.convert(severity)).toBe(severity);
    },
  );

  it.each([
    [
      'inventory/vulnerabilities-inventory-dashboard-tab.ndjson',
      'vulnerability-detection-inventory-vulnerability.severity',
    ],
    [
      'overview/vulnerabilities-overview-dashboard-tab.ndjson',
      'vulnerabilities_by_year_of_publication',
    ],
  ])('colors the label in %s', (definition, id) => {
    expect(getColors(definition, id)[UNDER_EVALUATION_SEVERITY_LABEL]).toBe(
      '#98A2B3',
    );
  });
});
