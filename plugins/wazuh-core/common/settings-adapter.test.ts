import { PLUGIN_SETTINGS } from './constants';
import { getUiSettingsDefinitions } from './settings-adapter';

describe('getUiSettingsDefinitions', () => {
  const uiSettings = getUiSettingsDefinitions(PLUGIN_SETTINGS);

  it.each`
    key                        | category
    ${'enrollment.dns'}        | ${'server management'}
    ${'enrollment.port'}       | ${'server management'}
    ${'enrollment.path'}       | ${'server management'}
    ${'enrollment.embed_ca'}   | ${'server management'}
    ${'timeout'}               | ${'server management'}
    ${'reports.csv.maxRows'}   | ${'reporting'}
    ${'check_updates.enabled'} | ${'general'}
  `('groups $key under $category', ({ key, category }) => {
    expect(uiSettings[key].category).toEqual([category]);
  });

  it('embeds the CA in the enrollment tokens by default', () => {
    expect(uiSettings['enrollment.embed_ca'].value).toBe(true);
  });

  it('registers only the settings above', () => {
    expect(Object.keys(uiSettings).sort()).toEqual(
      [
        'check_updates.enabled',
        'enrollment.dns',
        'enrollment.embed_ca',
        'enrollment.path',
        'enrollment.port',
        'reports.csv.maxRows',
        'timeout',
      ].sort(),
    );
  });
});

/* The platform checks the values forced through `uiSettings.overrides` against
these schemas on start, and refuses to start when one does not match. */
describe('override validation', () => {
  const uiSettings = getUiSettingsDefinitions(PLUGIN_SETTINGS);
  const validate = (key: string, value: unknown) => () =>
    uiSettings[key].schema.validate(value, {}, `overrides [${key}]`);

  /* YAML reads an unquoted port as a number. */
  it.each([443, '443', ''])('accepts %p as enrollment.port', value => {
    expect(validate('enrollment.port', value)).not.toThrow();
  });

  it.each([0, 65536, 'https'])('rejects %p as enrollment.port', value => {
    expect(validate('enrollment.port', value)).toThrow();
  });

  it('keeps the other text settings to text', () => {
    expect(validate('enrollment.path', 443)).toThrow();
  });
});
