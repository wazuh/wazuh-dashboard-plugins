import { errors } from '@opensearch-project/opensearch';
import { AxiosError } from 'axios';
import { isIndexerError } from './registration-errors';

describe('isIndexerError', () => {
  test.each([
    // The client fills `meta` with the request and response; the check does not read it
    ['ResponseError', new errors.ResponseError({ statusCode: 429 } as never)],
    ['ConnectionError', new errors.ConnectionError('refused', {} as never)],
    ['TimeoutError', new errors.TimeoutError('timed out', {} as never)],
    [
      'NoLivingConnectionsError',
      new errors.NoLivingConnectionsError('none', {} as never),
    ],
    ['RequestAbortedError', new errors.RequestAbortedError('aborted')],
  ])('recognizes the %s of the indexer client', (_name, error) => {
    expect(isIndexerError(error)).toBe(true);
  });

  test.each([
    ['an axios error', new AxiosError('Request failed with status code 502')],
    [
      'an error named like a client error',
      Object.assign(new Error(), { name: 'ResponseError' }),
    ],
    ['a non-error value', 'ResponseError'],
  ])('rejects %s', (_label, error) => {
    expect(isIndexerError(error)).toBe(false);
  });
});
