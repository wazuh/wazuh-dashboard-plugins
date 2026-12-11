import { isIndexerError } from './registration-errors';

describe('isIndexerError', () => {
  const withName = (name: string, extra: Record<string, unknown> = {}) =>
    Object.assign(new Error('failed'), { name, ...extra });

  test.each([
    'ResponseError',
    'ConnectionError',
    'TimeoutError',
    'NoLivingConnectionsError',
    'RequestAbortedError',
  ])('recognizes the %s of the indexer client', name => {
    expect(isIndexerError(withName(name, { meta: {} }))).toBe(true);
  });

  test.each([
    ['an axios error', withName('AxiosError', { isAxiosError: true })],
    ['a client error name without meta', withName('TimeoutError')],
    ['a plain error', new Error('failed')],
    ['a string', 'ResponseError'],
  ])('rejects %s', (_label, error) => {
    expect(isIndexerError(error)).toBe(false);
  });
});
