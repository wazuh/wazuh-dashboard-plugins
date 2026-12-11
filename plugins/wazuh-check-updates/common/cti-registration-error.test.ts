import { getCtiRegistrationErrorSource } from './cti-registration-error';

describe('getCtiRegistrationErrorSource', () => {
  test.each([
    ['indexer', 'indexer'],
    ['cti_console', 'cti_console'],
  ])('reads the %s source of an HTTP error body', (source, expected) => {
    expect(
      getCtiRegistrationErrorSource({ body: { attributes: { source } } }),
    ).toBe(expected);
  });

  test.each([
    ['an unknown source', { body: { attributes: { source: 'other' } } }],
    [
      'a body without attributes',
      { body: { message: 'Internal Server Error' } },
    ],
    ['an error without body', new Error('Network error')],
    ['undefined', undefined],
  ])('returns undefined for %s', (_label, error) => {
    expect(getCtiRegistrationErrorSource(error)).toBeUndefined();
  });
});
