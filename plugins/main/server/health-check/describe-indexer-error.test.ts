import { describeIndexerError } from './describe-indexer-error';

describe('describeIndexerError', () => {
  it.each([
    ['client error', { message: 'Response Error', meta: { statusCode: 401 } }],
    [
      'boom error',
      { message: 'Authentication Exception', output: { statusCode: 401 } },
    ],
    ['forbidden', { message: 'Forbidden', statusCode: 403 }],
  ])('names the rejected credentials for a %s', (_name, error) => {
    expect(
      describeIndexerError(Object.assign(new Error(error.message), error)),
    ).toMatch(/rejected the credentials of the dashboard.*keystore/);
  });

  it('gives the status when the client message is generic', () => {
    const error = Object.assign(new Error('Response Error'), {
      meta: { statusCode: 503 },
    });
    expect(describeIndexerError(error)).toBe(
      'The indexer answered with HTTP status 503.',
    );
  });

  it('keeps a specific message', () => {
    const error = Object.assign(new Error('circuit_breaking_exception'), {
      meta: { statusCode: 429 },
    });
    expect(describeIndexerError(error)).toBe('circuit_breaking_exception');
    expect(describeIndexerError(new Error('boom'))).toBe('boom');
    expect(describeIndexerError('text')).toBe('text');
  });
});
