// Same rule as the server API: 12 to 64 printable ASCII characters without
// spaces, with at least one letter and one digit.
const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d)[\x21-\x7e]{12,64}$/;

export const isValidPassword = (password: string): boolean =>
  PASSWORD_PATTERN.test(password);
