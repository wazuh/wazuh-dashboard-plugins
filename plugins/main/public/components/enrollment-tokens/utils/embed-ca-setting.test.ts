import { getEmbedCaSetting } from './embed-ca-setting';

let mockSettings: Record<string, unknown> = {};
let mockOverridden: string[] = [];
const mockGet = jest.fn(
  (key: string, defaultValue?: unknown) => mockSettings[key] ?? defaultValue,
);

jest.mock('../../../kibana-services', () => ({
  getUiSettings: () => ({
    get: mockGet,
    isOverridden: (key: string) => mockOverridden.includes(key),
  }),
}));

beforeEach(() => {
  mockSettings = {};
  mockOverridden = [];
  mockGet.mockClear();
});

describe('getEmbedCaSetting', () => {
  it('starts the switch on when the setting is not set', () => {
    expect(getEmbedCaSetting()).toEqual({ value: true, isOverridden: false });
  });

  it('asks for a fallback, so an unregistered setting does not throw', () => {
    getEmbedCaSetting();
    expect(mockGet).toHaveBeenCalledWith('enrollment.embed_ca', true);
  });

  it('starts the switch off when the setting is off', () => {
    mockSettings = { 'enrollment.embed_ca': false };
    expect(getEmbedCaSetting()).toEqual({ value: false, isOverridden: false });
  });

  /* Only a boolean `true` turns it on, so a stray string is not read as one. */
  it('ignores a value that is not a boolean', () => {
    mockSettings = { 'enrollment.embed_ca': 'true' };
    expect(getEmbedCaSetting().value).toBe(false);
  });

  it.each([true, false])(
    'reports the setting forced in the configuration file to %s',
    value => {
      mockSettings = { 'enrollment.embed_ca': value };
      mockOverridden = ['enrollment.embed_ca'];
      expect(getEmbedCaSetting()).toEqual({ value, isOverridden: true });
    },
  );
});
