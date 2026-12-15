import { isValidPassword } from './password-validation';

describe('isValidPassword', () => {
  it.each(['abcdefgh1234', 'Qa5rDw1234C3!', `a1${'!'.repeat(62)}`])(
    'accepts %s',
    password => {
      expect(isValidPassword(password)).toBe(true);
    },
  );

  it.each([
    ['a space', 'Qa5r Dw1234C3!'],
    ['a non-ASCII character', 'Qa5rDw1234C3ñ'],
    ['no digit', 'abcdefghijkl!'],
    ['no letter', '123456789012!'],
    ['11 characters', 'abcdefgh123'],
    ['65 characters', `a1${'!'.repeat(63)}`],
  ])('rejects a password with %s', (_case, password) => {
    expect(isValidPassword(password)).toBe(false);
  });
});
