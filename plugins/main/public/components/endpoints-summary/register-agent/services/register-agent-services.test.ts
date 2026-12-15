import * as RegisterAgentService from './register-agent-services';

jest.mock('../../../../react-services', () => ({
  ...(jest.requireActual('../../../../react-services') as object),
  WzRequest: () => ({
    apiReq: jest.fn(),
  }),
}));

describe('parseRegisterAgentFormValues', () => {
  const osOptions = [
    {
      icon: '',
      title: 'LINUX',
      hr: true,
      architecture: ['DEB amd64'],
    },
  ] as any;

  const formValues = [
    { name: 'operatingSystemSelection', value: 'DEB amd64' },
    { name: 'serverAddress', value: '1.1.1.1' },
    { name: 'serverPort', value: '' },
    { name: 'serverPath', value: '' },
    { name: 'agentName', value: 'agent1' },
    { name: 'agentGroups', value: [] },
  ] as any;

  /* The switch and the CA path are ordinary optional parameters, so they reach
  the command generator through the same passthrough as the other fields. */
  it('forwards the SSL verification switch as a boolean', () => {
    const result = RegisterAgentService.parseRegisterAgentFormValues(
      [...formValues, { name: 'sslVerification', value: false }],
      osOptions,
    );
    expect(result.optionalParams.sslVerification).toBe(false);
  });
});

describe('parseRegisterAgentFormValues - enrollment token interaction', () => {
  const osOptions = [
    {
      icon: '',
      title: 'LINUX',
      hr: true,
      architecture: ['DEB amd64'],
    },
  ] as any;

  const baseValues = [
    { name: 'operatingSystemSelection', value: 'DEB amd64' },
    { name: 'serverAddress', value: 'manager.example.com' },
    { name: 'serverPort', value: '1517' },
    { name: 'serverPath', value: '' },
    { name: 'agentName', value: 'agent1' },
    { name: 'agentGroups', value: [] },
  ] as any;

  const initialValuesWithToken = () =>
    ({
      operatingSystem: { name: '', architecture: '' },
      optionalParams: {
        enrollmentToken: 'eyJ2ZXIiOjEs',
        agentName: '',
        agentGroups: '',
        sslVerification: true,
      },
    } as any);

  /* The lifetime and the number of enrollments parameterize the request that
  mints the token, so they are not deployment variables and must not reach the
  command generator, which throws on a parameter it has no definition for. */
  it('leaves the token request parameters out of the optional parameters', () => {
    const result = RegisterAgentService.parseRegisterAgentFormValues(
      [
        ...baseValues,
        { name: 'enrollmentTokenTtl', value: '12h' },
        { name: 'enrollmentTokenMaxUses', value: '50' },
      ],
      osOptions,
    );

    expect(result.optionalParams).not.toHaveProperty('enrollmentTokenTtl');
    expect(result.optionalParams).not.toHaveProperty('enrollmentTokenMaxUses');
  });

  /* The token names the manager, so the endpoint fields only parameterize the
  mint request and never reach the command generator. */
  it('leaves the endpoint fields out of the optional parameters', () => {
    const result = RegisterAgentService.parseRegisterAgentFormValues(
      baseValues,
      osOptions,
      initialValuesWithToken(),
    );

    expect(result.optionalParams.enrollmentToken).toBe('eyJ2ZXIiOjEs');
    expect(result.optionalParams).not.toHaveProperty('serverAddress');
    expect(result.optionalParams).not.toHaveProperty('serverPort');
    expect(result.optionalParams).not.toHaveProperty('serverPath');
  });

  it('keeps verification turned off beside a token', () => {
    const result = RegisterAgentService.parseRegisterAgentFormValues(
      [...baseValues, { name: 'sslVerification', value: false }],
      osOptions,
      initialValuesWithToken(),
    );

    expect(result.optionalParams.sslVerification).toBe(false);
  });
});
