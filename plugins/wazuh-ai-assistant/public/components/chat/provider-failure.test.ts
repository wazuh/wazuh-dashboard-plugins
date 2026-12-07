import { describeProviderFailure } from './provider-failure';

describe('describeProviderFailure', () => {
  it.each([
    [
      401,
      'The provider needs a valid API key. Set it in the provider settings.',
    ],
    [
      403,
      'The provider refused the request. Check the API key and the model in the provider settings.',
    ],
    [
      404,
      'The provider did not find the model. Check the model name and the URL in the provider settings.',
    ],
  ])('points %i to the provider settings', (status, summary) => {
    expect(describeProviderFailure(status, false)).toEqual({
      summary,
      fixedInProviderSettings: true,
    });
  });

  it.each([401, 403, 404])(
    'asks for the administrator on %i when settings are locked',
    status => {
      const failure = describeProviderFailure(status, true);
      expect(failure?.summary).toContain('Ask your administrator');
      expect(failure?.summary).not.toContain('provider settings');
      expect(failure?.fixedInProviderSettings).toBe(true);
    },
  );

  it('tells to wait on 429, locked or not, with nothing to fix in the settings', () => {
    const expected = {
      summary:
        'The provider is limiting requests. Wait a moment and try again.',
      fixedInProviderSettings: false,
    };
    expect(describeProviderFailure(429, false)).toEqual(expected);
    expect(describeProviderFailure(429, true)).toEqual(expected);
  });

  it.each([401, 403, 404])(
    'holds back %i while the lock is not known, so a locked deployment never reads "Set it" first',
    status => {
      expect(describeProviderFailure(status, null)).toBeUndefined();
    },
  );

  it('explains 429 while the lock is not known: its fix is not in the settings', () => {
    expect(describeProviderFailure(429, null)?.fixedInProviderSettings).toBe(
      false,
    );
  });

  it.each([undefined, 400, 402, 500, 503])('leaves %s unexplained', status => {
    expect(describeProviderFailure(status, false)).toBeUndefined();
  });
});
