import { extractErrorMessage } from './extract-error-message';

const createAxiosError = (message?: string, response?: any) => ({
  isAxiosError: true,
  message,
  response,
});

describe('extractErrorMessage', () => {
  it.each`
    title                                             | error                                                                                                     | expected
    ${'axios error with detail'}                      | ${createAxiosError('Request failed with status code 403', { data: { detail: 'Permission denied' } })}     | ${'Permission denied'}
    ${'axios error without response'}                 | ${createAxiosError('connect ECONNREFUSED 127.0.0.1:55000')}                                               | ${'connect ECONNREFUSED 127.0.0.1:55000'}
    ${'axios error with a response without detail'}   | ${createAxiosError('Request failed with status code 502', { data: '<html></html>' })}                     | ${'Request failed with status code 502'}
    ${'axios error without detail nor message'}       | ${createAxiosError()}                                                                                     | ${'Unknown error'}
    ${'generic error'}                                | ${new Error('Unexpected error')}                                                                          | ${'Unexpected error'}
    ${'undefined'}                                    | ${undefined}                                                                                              | ${'Unknown error'}
  `('returns a text: $title', ({ error, expected }) => {
    expect(extractErrorMessage(error)).toBe(expected);
  });
});
