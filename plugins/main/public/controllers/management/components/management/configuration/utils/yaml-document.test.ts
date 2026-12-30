import { get } from 'lodash';
import {
  parseYaml,
  readYamlError,
  setYamlValue,
  type YamlPath,
  type YamlValue,
} from './yaml-document';

const FILE = `# Manager - Default configuration
# More info at: https://documentation.example.com

global:
  agents_disconnection_time: "15m" # keep this short

# Format of the internal logs: "plain", "json", or both as two list items.
logging:
  log_format:
    - "plain" # human readable

remote:
  https:
    port: 1517
    bind_addr: '0.0.0.0'
    # The certificate is renewed by a script
    certificate: "/etc/certs/remoted.pem"
  agents:
    allow_higher_versions: false

indexer:
  hosts:
    # first node
    - "https://10.0.0.1:9200"
    - "https://10.0.0.2:9200" # second node
    - "https://10.0.0.3:9200"

auth:
  port: 1515
  # ssl_agent_ca: ""
  force:
    after_registration_time: 1h
  use_password: true

cluster:
  key: "*****" # masked
  hidden: false
`;

/** The lines that differ, as a minimal diff: `-removed` / `+added`. */
const changedLines = (before: string, after: string) => {
  const oldLines = before.split('\n');
  const newLines = after.split('\n');
  let start = 0;
  while (oldLines[start] === newLines[start] && start < oldLines.length) {
    start++;
  }
  let end = 0;
  while (
    end < Math.min(oldLines.length, newLines.length) - start &&
    oldLines.at(-1 - end) === newLines.at(-1 - end)
  ) {
    end++;
  }
  return [
    ...oldLines.slice(start, oldLines.length - end).map(line => `-${line}`),
    ...newLines.slice(start, newLines.length - end).map(line => `+${line}`),
  ];
};

const comments = (text: string) =>
  text.split('\n').flatMap(line => line.match(/(?:^|\s)(#.*)$/)?.[1] ?? []);

const edit = (path: string, value: YamlValue, source = FILE) => {
  const edited = setYamlValue(source, path.split('.'), value);
  expect(readYamlError(edited)).toBe(false);
  expect(get(parseYaml(edited), path)).toEqual(value);
  return edited;
};

describe('setYamlValue', () => {
  it.each`
    change                            | path                                    | value          | diff
    ${'a number'}                     | ${'remote.https.port'}                  | ${1600}        | ${['-    port: 1517', '+    port: 1600']}
    ${'a double-quoted string'}       | ${'global.agents_disconnection_time'}   | ${'1h'}        | ${['-  agents_disconnection_time: "15m" # keep this short', '+  agents_disconnection_time: "1h" # keep this short']}
    ${'a single-quoted string'}       | ${'remote.https.bind_addr'}             | ${'::1'}       | ${["-    bind_addr: '0.0.0.0'", "+    bind_addr: '::1'"]}
    ${'an unquoted string'}           | ${'auth.force.after_registration_time'} | ${'2h'}        | ${['-    after_registration_time: 1h', '+    after_registration_time: 2h']}
    ${'an unquoted string to digits'} | ${'auth.force.after_registration_time'} | ${'900'}       | ${['-    after_registration_time: 1h', '+    after_registration_time: "900"']}
    ${'a boolean'}                    | ${'auth.use_password'}                  | ${false}       | ${['-  use_password: true', '+  use_password: false']}
    ${'text YAML would misread'}      | ${'remote.https.certificate'}           | ${'a "b": #c'} | ${['-    certificate: "/etc/certs/remoted.pem"', '+    certificate: "a \\"b\\": #c"']}
  `('changes only the value of $change', ({ path, value, diff }) => {
    expect(changedLines(FILE, edit(path, value))).toEqual(diff);
  });

  it.each`
    change                         | values                                                                                      | diff
    ${'edits one item'}            | ${['https://10.0.0.1:9200', 'https://new:9200', 'https://10.0.0.3:9200']}                   | ${['-    - "https://10.0.0.2:9200" # second node', '+    - "https://new:9200" # second node']}
    ${'adds an item at the end'}   | ${['https://10.0.0.1:9200', 'https://10.0.0.2:9200', 'https://10.0.0.3:9200', 'https://d']} | ${['+    - "https://d"']}
    ${'removes the last item'}     | ${['https://10.0.0.1:9200', 'https://10.0.0.2:9200']}                                       | ${['-    - "https://10.0.0.3:9200"']}
    ${'keeps a removed item note'} | ${['https://10.0.0.1:9200', 'https://10.0.0.3:9200']}                                       | ${['-    - "https://10.0.0.2:9200" # second node', '+    # second node']}
    ${'removes the first item'}    | ${['https://10.0.0.2:9200', 'https://10.0.0.3:9200']}                                       | ${['-    - "https://10.0.0.1:9200"']}
  `('$change of a list', ({ values, diff }) => {
    expect(changedLines(FILE, edit('indexer.hosts', values))).toEqual(diff);
  });

  it('empties a list without losing its comments', () => {
    const edited = edit('logging.log_format', []);
    expect(edited).toContain('  log_format: []\n');
    expect(comments(edited)).toEqual(comments(FILE));
  });

  it.each`
    place                               | path                                     | value               | diff
    ${'after its siblings'}             | ${'auth.purge'}                          | ${true}             | ${['+  purge: true']}
    ${'in a section in the middle'}     | ${'remote.https.global_prefix'}          | ${'/x/'}            | ${['+    global_prefix: "/x/"']}
    ${'after a nested section'}         | ${'remote.legacy.port'}                  | ${1514}             | ${['+  legacy:', '+    port: 1514']}
    ${'as a list'}                      | ${'indexer.ssl.certificate_authorities'} | ${['/a.pem', '/b']} | ${['+  ssl:', '+    certificate_authorities:', '+      - "/a.pem"', '+      - "/b"']}
    ${'in several new levels'}          | ${'auth.force.disconnected_time.value'}  | ${'1h'}             | ${['+    disconnected_time:', '+      value: "1h"']}
    ${'in a new section at the bottom'} | ${'vulnerability-detection.enabled'}     | ${false}            | ${['+vulnerability-detection:', '+  enabled: false', '+']}
  `('adds a missing option $place', ({ path, value, diff }) => {
    expect(changedLines(FILE, edit(path, value))).toEqual(diff);
  });

  it('takes an option out and keeps the comments around it', () => {
    expect(
      changedLines(FILE, edit('global.agents_disconnection_time', undefined)),
    ).toEqual([
      '-global:',
      '-  agents_disconnection_time: "15m" # keep this short',
      '+global: {}',
      '+  # keep this short',
    ]);
    expect(changedLines(FILE, edit('remote.https.port', undefined))).toEqual([
      '-    port: 1517',
    ]);
    expect(changedLines(FILE, edit('cluster.key', undefined))).toEqual([
      '-  key: "*****" # masked',
      '+  # masked',
    ]);
  });

  it('returns the same text when the option to remove is not there', () => {
    expect(setYamlValue(FILE, ['auth', 'ciphers'], undefined)).toBe(FILE);
  });

  it.each`
    layout                         | source                                      | path     | value         | result
    ${'an empty file'}             | ${''}                                       | ${'a.b'} | ${1}          | ${'a:\n  b: 1\n'}
    ${'only comments'}             | ${'# note\n'}                               | ${'a.b'} | ${1}          | ${'# note\na:\n  b: 1\n'}
    ${'no line break at the end'}  | ${'a:\n  b: 1'}                             | ${'a.c'} | ${2}          | ${'a:\n  b: 1\n  c: 2'}
    ${'Windows line breaks'}       | ${'a:\r\n  b: 1 # x\r\nc: 1\r\n'}           | ${'a.d'} | ${2}          | ${'a:\r\n  b: 1 # x\r\n  d: 2\r\nc: 1\r\n'}
    ${'an option without a value'} | ${'a:\n  b: # note\n  c: 1\n'}              | ${'a.b'} | ${2}          | ${'a:\n  b: 2 # note\n  c: 1\n'}
    ${'a section without options'} | ${'a: # note\nc: 1\n'}                      | ${'a.b'} | ${2}          | ${'a: # note\n  b: 2\nc: 1\n'}
    ${'an empty inline section'}   | ${'a: {} # note\nc: 1\n'}                   | ${'a.b'} | ${2}          | ${'a: # note\n  b: 2\nc: 1\n'}
    ${'a wider indentation'}       | ${'a:\n    b: 1\n'}                         | ${'c.d'} | ${2}          | ${'a:\n    b: 1\n\nc:\n    d: 2\n'}
    ${'an inline list'}            | ${'a:\n  b: [x, y] # note\n'}               | ${'a.b'} | ${['z']}      | ${'a:\n  b: ["z"] # note\n'}
    ${'a list at the key column'}  | ${'a:\n  b:\n  - x\n  c: 1\n'}              | ${'a.b'} | ${['x', 'y']} | ${'a:\n  b:\n  - x\n  - y\n  c: 1\n'}
    ${'quoted keys'}               | ${'"a":\n  "b": 1\n'}                       | ${'a.b'} | ${2}          | ${'"a":\n  "b": 2\n'}
    ${'a value in several lines'}  | ${'a:\n  b: |\n    one\n    two\n  c: 1\n'} | ${'a.b'} | ${'x'}        | ${'a:\n  b: "x"\n  c: 1\n'}
  `('edits $layout', ({ source, path, value, result }) => {
    expect(edit(path, value, source)).toBe(result);
  });

  it('keeps the comments of a layout it cannot edit in place', () => {
    const source = '# top\na: { b: 1, c: 2 } # inline\nd: 1 # last\n';
    const edited = edit('a.x', 3, source);
    expect(comments(edited)).toEqual(['# top', '# inline', '# last']);
  });

  it('keeps every comment and every other option, whichever option changes', () => {
    const data = parseYaml(FILE);
    const paths: YamlPath[] = [];
    const collect = (value: unknown, path: string[]) => {
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        for (const [key, child] of Object.entries(value)) {
          collect(child, [...path, key]);
        }
      } else {
        paths.push(path);
      }
    };
    collect(data, []);
    expect(paths.length).toBeGreaterThan(10);

    const sorted = (text: string) => comments(text).sort();
    for (const path of paths) {
      for (const value of ['changed', 7, false, ['a', 'b'], undefined]) {
        const edited = edit(path.join('.'), value);
        expect(sorted(edited)).toEqual(sorted(FILE));
      }
    }
  });
});

describe('readYamlError', () => {
  it('accepts a manager file, with and without options', () => {
    expect(readYamlError(FILE)).toBe(false);
    expect(readYamlError('')).toBe(false);
    expect(readYamlError('# only a comment\n')).toBe(false);
  });

  it('says where the text stops being YAML', () => {
    const issue = readYamlError('global:\n  a: "unclosed\nauth:\n');
    expect(issue).toMatchObject({ line: expect.any(Number) });
    expect(issue && issue.message).toMatch(
      /^YAML is not valid at line \d+, column \d+: [^\n]+$/,
    );
  });

  it.each`
    problem                    | text
    ${'a duplicated option'}   | ${'auth:\n  port: 1\n  port: 2\n'}
    ${'several documents'}     | ${'a: 1\n---\nb: 2\n'}
    ${'an unquoted mask'}      | ${'cluster:\n  key: *****\n'}
    ${'the former XML format'} | ${'<wazuh_config>\n  <global/>\n</wazuh_config>\n'}
    ${'a list'}                | ${'- a\n- b\n'}
  `('rejects $problem', ({ text }) => {
    expect(readYamlError(text)).toMatchObject({ line: expect.any(Number) });
  });
});
