import {
  getDefaultValue,
  getManagerOption,
  getSectionDefaults,
  toOptionValue,
  validateManagerOption,
} from './manager-schema';

const option = (name: string) => getManagerOption(name.split('.'));

describe('getManagerOption', () => {
  it.each`
    name                                  | control
    ${'auth.port'}                        | ${'number'}
    ${'auth.disabled'}                    | ${'switch'}
    ${'cluster.node_type'}                | ${'select'}
    ${'logging.log_format'}               | ${'checkboxes'}
    ${'indexer.hosts'}                    | ${'list'}
    ${'global.agents_disconnection_time'} | ${'text'}
    ${'remote.https.certificate'}         | ${'text'}
  `('edits $name with a $control', ({ name, control }) => {
    expect(option(name)).toMatchObject({ name, control });
  });

  it('gives the description and the choices of the schema', () => {
    const { choices, description } = option('cluster.node_type');
    expect(choices).toEqual(['master', 'worker']);
    expect(description).toEqual(expect.any(String));
  });

  it('throws on an option that is not in the schema', () => {
    expect(() => option('auth.not_an_option')).toThrow(
      'Unknown manager option: auth.not_an_option',
    );
  });
});

describe('defaults of the legacy listener', () => {
  const enabled = option('remote.legacy.enabled');

  it('is off without its section, and on with it', () => {
    expect(getDefaultValue(enabled, {})).toBe(false);
    expect(getDefaultValue(enabled, { remote: { legacy: {} } })).toBe(true);
  });

  it('stays off when another option adds the section', () => {
    expect(getSectionDefaults(['remote', 'legacy', 'port'], {})).toEqual([
      { path: ['remote', 'legacy', 'enabled'], value: false },
    ]);
  });

  it('adds nothing for its own option or once the section exists', () => {
    expect(getSectionDefaults(['remote', 'legacy', 'enabled'], {})).toEqual([]);
    expect(
      getSectionDefaults(['remote', 'legacy', 'port'], {
        remote: { legacy: {} },
      }),
    ).toEqual([]);
  });
});

describe('toOptionValue', () => {
  it.each`
    name                                  | text      | saved        | value
    ${'auth.port'}                        | ${'1515'} | ${undefined} | ${1515}
    ${'auth.port'}                        | ${'15a'}  | ${1515}      | ${'15a'}
    ${'auth.port'}                        | ${''}     | ${1515}      | ${undefined}
    ${'global.agents_disconnection_time'} | ${'900'}  | ${'15m'}     | ${'900'}
    ${'global.agents_disconnection_time'} | ${'900'}  | ${600}       | ${900}
    ${'cluster.name'}                     | ${'123'}  | ${'wazuh'}   | ${'123'}
  `('writes "$text" in $name as $value', ({ name, text, saved, value }) => {
    expect(toOptionValue(option(name), text, saved)).toBe(value);
  });
});

describe('validateManagerOption', () => {
  const messageOf = (name: string, value: unknown) =>
    validateManagerOption(option(name), value)?.message;

  it.each`
    name                                  | value
    ${'auth.port'}                        | ${1515}
    ${'auth.port'}                        | ${undefined}
    ${'auth.disabled'}                    | ${false}
    ${'cluster.node_type'}                | ${'worker'}
    ${'global.agents_disconnection_time'} | ${'15m'}
    ${'global.agents_disconnection_time'} | ${900}
    ${'logging.log_format'}               | ${['plain', 'json']}
    ${'indexer.hosts'}                    | ${['https://10.0.0.1:9200']}
  `('accepts $value in $name', ({ name, value }) => {
    expect(validateManagerOption(option(name), value)).toBeUndefined();
  });

  it.each`
    name                                  | value         | message
    ${'auth.port'}                        | ${0}          | ${'Enter a whole number from 1 to 65535'}
    ${'auth.port'}                        | ${70000}      | ${'Enter a whole number from 1 to 65535'}
    ${'auth.port'}                        | ${'15a'}      | ${'Enter a whole number from 1 to 65535'}
    ${'auth.disabled'}                    | ${'yes'}      | ${'The value must be true or false'}
    ${'cluster.node_type'}                | ${'client'}   | ${'Select one of the values of the list'}
    ${'global.agents_disconnection_time'} | ${'0'}        | ${/longer than zero/}
    ${'global.agents_disconnection_time'} | ${0}          | ${/longer than zero/}
    ${'global.agents_disconnection_time'} | ${'15 min'}   | ${/such as 30s, 15m or 1d/}
    ${'logging.log_format'}               | ${[]}         | ${'Select at least one value'}
    ${'indexer.hosts'}                    | ${'10.0.0.1'} | ${'The value must be a list'}
  `('rejects $value in $name', ({ name, value, message }) => {
    expect(messageOf(name, value)).toMatch(message);
  });

  it('says which items of a list are wrong', () => {
    expect(
      validateManagerOption(option('indexer.hosts'), [
        'https://10.0.0.1:9200',
        '10.0.0.1',
        '',
        'https://10.0.0.1:9200',
      ]),
    ).toEqual({
      items: [
        undefined,
        expect.stringContaining('Enter an http:// or https:// address'),
        'Enter a value or remove it',
        'This value is already in the list',
      ],
    });
  });
});
