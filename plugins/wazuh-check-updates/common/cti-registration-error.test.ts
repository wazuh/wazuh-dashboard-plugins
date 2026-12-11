import {
  CTI_REGISTRATION_ERROR_SOURCE,
  getCtiRegistrationErrorSource,
} from './cti-registration-error';

describe('getCtiRegistrationErrorSource', () => {
  test.each(Object.values(CTI_REGISTRATION_ERROR_SOURCE))(
    'reads the %s source of an HTTP error',
    source => {
      expect(
        getCtiRegistrationErrorSource({ body: { attributes: { source } } }),
      ).toBe(source);
    },
  );

  test.each([
    ['an unknown source', { body: { attributes: { source: 'other' } } }],
    ['a body without a source', { body: { message: 'Internal Server Error' } }],
    ['an error without body', new Error('Network error')],
    ['no error', undefined],
  ])('ignores %s', (_label, error) => {
    expect(getCtiRegistrationErrorSource(error)).toBeUndefined();
  });
});
