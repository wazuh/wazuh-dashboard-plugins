import { buildCsv } from './data-grid-csv';

describe('buildCsv', () => {
  it('writes the fields in the given order, without a trailing line break', () => {
    expect(
      buildCsv(
        [
          { name: 'a', id: 1 },
          { id: 2, name: 'b' },
        ],
        ['id', 'name'],
      ),
    ).toBe('id,name\n1,a\n2,b');
  });

  it('leaves null, undefined, empty and missing values empty', () => {
    expect(
      buildCsv([{ a: null, b: undefined, c: '' }], ['a', 'b', 'c', 'd']),
    ).toBe('a,b,c,d\n,,,');
  });

  it('keeps zero and false', () => {
    expect(buildCsv([{ a: 0, b: false }], ['a', 'b'])).toBe('a,b\n0,false');
  });

  it('quotes commas, quotes and line breaks in values', () => {
    expect(
      buildCsv(
        [{ a: 'x,y', b: 'say "hi"', c: 'l1\nl2', d: 'cr\rx', e: ' pad ' }],
        ['a', 'b', 'c', 'd', 'e'],
      ),
    ).toBe('a,b,c,d,e\n"x,y","say ""hi""","l1\nl2","cr\rx", pad ');
  });

  it('escapes the header names once', () => {
    expect(buildCsv([{}], ['a,b', 'q"t'])).toBe('"a,b","q""t"\n,');
  });

  it('writes arrays and objects as JSON and dates as text', () => {
    const date = new Date(0);

    expect(
      buildCsv(
        [{ list: [1, null], object: { key: 'v' }, empty: [], date }],
        ['list', 'object', 'empty', 'date'],
      ),
    ).toBe(
      `list,object,empty,date\n"[1,null]","{""key"":""v""}",[],${date.toString()}`,
    );
  });

  it('resolves field paths in nested objects and arrays', () => {
    const row = {
      os: { name: 'linux' },
      items: [{ id: 1 }, {}],
      'agent.name': 'flat',
    };

    expect(
      buildCsv([row], ['os.name', 'items.id', 'agent.name', 'os.name.keyword']),
    ).toBe(
      'os.name,items.id,agent.name,os.name.keyword\nlinux,"[1,null]",flat,',
    );
  });

  it('prefers the nested path over a key that contains the dots', () => {
    expect(
      buildCsv([{ 'agent.id': 'flat', agent: { id: '001' } }], ['agent.id']),
    ).toBe('agent.id\n001');
  });
});
