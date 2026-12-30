import {
  Lexer,
  LineCounter,
  Scalar,
  YAMLMap,
  YAMLSeq,
  isMap,
  isScalar,
  isSeq,
  parseDocument,
  visit,
  type Alias,
  type Document,
  type Node,
  type Pair,
} from 'yaml';
import { cloneDeep, isEqual, set, unset } from 'lodash';
import { i18n } from '@osd/i18n';
import type { EditorIssue } from './editor-issues';

/** Where an option lives in the document, one key per level. */
export type YamlPath = readonly string[];

/** What the options hold. `undefined` means the option is not in the file. */
export type YamlValue = string | number | boolean | string[] | undefined;

const DEFAULT_INDENT = 2;

const parse = (text: string, lineCounter = new LineCounter()) =>
  parseDocument(text, { lineCounter, prettyErrors: true });

/** An alias (`*name`) to an anchor that doesn't exist, which the library only
 * reports when the data is read. An unquoted `*****` mask is one of these. */
const findUnresolvedAlias = (document: Document) => {
  let unresolved: Alias | undefined;
  visit(document, {
    Alias(_key, node) {
      if (!node.resolve(document)) {
        unresolved = node;
        return visit.BREAK;
      }
    },
  });
  return unresolved;
};

const notValidAt = (line: number, column: number, reason: string) => ({
  message: i18n.translate(
    'wazuh.configuration.yamlDocument.notValidAtPosition',
    {
      defaultMessage:
        'YAML is not valid at line {line}, column {column}: {reason}',
      values: { line, column, reason },
    },
  ),
  line,
  column,
});

/**
 * Check that the text is YAML the configuration can be read from: well-formed,
 * a single document, and a set of options at the top level.
 *
 * The schema is out of scope. The manager owns it and reports the violations
 * when the file is uploaded.
 *
 * @returns The first error and its position, or `false` when there is none.
 */
export const readYamlError = (text: string): false | EditorIssue => {
  const lineCounter = new LineCounter();
  const document = parse(text, lineCounter);
  const [error] = document.errors;

  if (error) {
    const [position] = error.linePos ?? [];
    // The library adds the position and a code frame after the reason.
    const reason = error.message
      .split('\n')[0]
      .replace(/ at line \d+, column \d+:?$/, '');

    return position
      ? notValidAt(position.line, position.col, reason)
      : {
          message: i18n.translate('wazuh.configuration.yamlDocument.notValid', {
            defaultMessage: 'YAML is not valid: {reason}',
            values: { reason },
          }),
        };
  }

  const alias = findUnresolvedAlias(document);
  if (alias) {
    const { line, col } = lineCounter.linePos(alias.range?.[0] ?? 0);
    return notValidAt(
      line,
      col,
      i18n.translate('wazuh.configuration.yamlDocument.unquotedAsterisk', {
        defaultMessage: 'a value that starts with * must be quoted',
      }),
    );
  }

  if (document.contents !== null && !isMap(document.contents)) {
    return {
      message: i18n.translate('wazuh.configuration.yamlDocument.notAMap', {
        defaultMessage:
          'The file must hold a list of options, such as "global:"',
      }),
      line: 1,
      column: 1,
    };
  }

  return false;
};

/** Read the document as plain data. Only for text without a YAML error. */
export const parseYaml = (text: string): Record<string, unknown> =>
  (parse(text).toJS() as Record<string, unknown> | null) ?? {};

interface TextEdit {
  start: number;
  end: number;
  text: string;
}

const applyTextEdits = (source: string, edits: TextEdit[]) =>
  [...edits]
    .sort((a, b) => b.start - a.start)
    .reduce(
      (text, { start, end, text: replacement }) =>
        text.slice(0, start) + replacement + text.slice(end),
      source,
    );

const lineStart = (source: string, offset: number) =>
  source.lastIndexOf('\n', offset - 1) + 1;

/** Offset just after the line break that ends the line of `offset`. */
const nextLine = (source: string, offset: number) => {
  const lineBreak = source.indexOf('\n', offset);
  return lineBreak === -1 ? source.length : lineBreak + 1;
};

const eolOf = (source: string) => (source.includes('\r\n') ? '\r\n' : '\n');

const valueRange = (node: Node): [number, number] => {
  const [start, end] = node.range as [number, number, number];
  return [start, end];
};

/** Offset where the text of a pair ends, without its trailing comment. */
const pairEnd = (pair: Pair<Node, Node | null>): number => {
  const { value } = pair;
  if (isMap(value) && !value.flow && value.items.length) {
    return pairEnd(value.items.at(-1) as Pair<Node, Node | null>);
  }
  if (isSeq(value) && !value.flow && value.items.length) {
    return valueRange(value.items.at(-1) as Node)[1];
  }
  return value?.range ? value.range[1] : valueRange(pair.key)[1];
};

/** First line that does not belong to the text ending at `end`. A block scalar
 * already ends after its line break. */
const lineAfter = (source: string, end: number) =>
  source[end - 1] === '\n' ? end : nextLine(source, end);

const findPair = (map: YAMLMap, key: string) =>
  map.items.find(
    ({ key: candidate }) =>
      isScalar(candidate) && String(candidate.value) === key,
  ) as Pair<Node, Node | null> | undefined;

/** Offset just after the `:` of a pair. */
const afterColon = (source: string, pair: Pair<Node, Node | null>) =>
  source.indexOf(':', valueRange(pair.key)[1]) + 1;

/** Comments between two offsets, each on its own line at the given column. */
const commentsBetween = (
  source: string,
  start: number,
  end: number,
  column: number,
) => {
  const comments: string[] = [];
  let offset = 0;
  let isScalarNext = false;

  for (const token of new Lexer().lex(source)) {
    // The lexer adds these control characters, which are not in the source, to
    // mark the start of a document and of a scalar.
    if (token === '\u0002' || token === '\u0018' || token === '\u001F') {
      isScalarNext = token === '\u001F';
      continue;
    }
    if (
      token.startsWith('#') &&
      !isScalarNext &&
      offset >= start &&
      offset < end
    ) {
      comments.push(token.trimEnd());
    }
    isScalarNext = false;
    offset += token.length;
  }

  return comments
    .map(comment => `${' '.repeat(column)}${comment}${eolOf(source)}`)
    .join('');
};

const isSafePlain = (value: string) => {
  if (value === '' || /[\n\r]/.test(value)) {
    return false;
  }
  const document = parse(`- ${value}`);
  return !document.errors.length && isEqual(document.toJS(), [value]);
};

/** Write a scalar, keeping the quotes of the one it replaces. */
const formatScalar = (
  value: string | number | boolean,
  style: string = Scalar.QUOTE_DOUBLE,
) => {
  if (typeof value !== 'string') {
    return String(value);
  }
  if (style === Scalar.PLAIN && isSafePlain(value)) {
    return value;
  }
  if (style === Scalar.QUOTE_SINGLE && !/[\p{Cc}]/u.test(value)) {
    return `'${value.replaceAll("'", "''")}'`;
  }
  return JSON.stringify(value);
};

const formatFlowList = (values: string[]) =>
  `[${values.map(value => formatScalar(value)).join(', ')}]`;

/** Columns the document indents each level with. */
const indentOf = (source: string, root: YAMLMap) => {
  for (const { value } of root.items) {
    if (isMap(value) && !value.flow && value.items.length) {
      const [start] = valueRange(value.items[0].key as Node);
      return start - lineStart(source, start);
    }
  }
  return DEFAULT_INDENT;
};

/** Lines for `path: value`, where every key of the path is new. */
const formatNewOption = (
  path: YamlPath,
  value: Exclude<YamlValue, undefined>,
  column: number,
  indent: number,
  eol: string,
): string => {
  const [key, ...rest] = path;
  const prefix = `${' '.repeat(column)}${key}:`;

  if (rest.length) {
    return `${prefix}${eol}${formatNewOption(
      rest,
      value,
      column + indent,
      indent,
      eol,
    )}`;
  }
  if (!Array.isArray(value)) {
    return `${prefix} ${formatScalar(value)}${eol}`;
  }
  if (!value.length) {
    return `${prefix} []${eol}`;
  }
  const items = value.map(
    item => `${' '.repeat(column + indent)}- ${formatScalar(item)}${eol}`,
  );
  return `${prefix}${eol}${items.join('')}`;
};

const insertAt = (source: string, offset: number, text: string): TextEdit => ({
  start: offset,
  end: offset,
  // The last line of the file may have no line break.
  text:
    offset > 0 && source[offset - 1] !== '\n'
      ? `${eolOf(source)}${text.trimEnd()}`
      : text,
});

/** Edit a list item by item, so the comments stay next to their items. */
const editList = (
  source: string,
  list: YAMLSeq<Node>,
  values: string[],
): TextEdit[] => {
  const current = list.items.map(item =>
    isScalar(item) ? String(item.value) : undefined,
  );
  let head = 0;
  while (
    head < Math.min(current.length, values.length) &&
    current[head] === values[head]
  ) {
    head++;
  }
  let tail = 0;
  while (
    tail < Math.min(current.length, values.length) - head &&
    current.at(-1 - tail) === values.at(-1 - tail)
  ) {
    tail++;
  }

  const removedOrReplaced = list.items.slice(head, current.length - tail);
  const added = values.slice(head, values.length - tail);
  const [listStart] = valueRange(list);
  const column = listStart - lineStart(source, listStart);

  const edits = removedOrReplaced.map((item, index): TextEdit => {
    const [start, end] = valueRange(item);
    if (index < added.length) {
      return {
        start,
        end,
        text: formatScalar(added[index], (item as Scalar).type),
      };
    }
    const from = lineStart(source, start);
    const to = lineAfter(source, end);
    return {
      start: from,
      end: to,
      text: commentsBetween(source, from, to, column),
    };
  });

  const inserted = added.slice(removedOrReplaced.length);
  if (inserted.length) {
    const previous = list.items[current.length - tail - 1];
    const offset = previous
      ? lineAfter(source, valueRange(previous)[1])
      : lineStart(source, listStart);
    const style = (list.items[0] as Scalar).type;
    edits.push(
      insertAt(
        source,
        offset,
        inserted
          .map(
            item =>
              `${' '.repeat(column)}- ${formatScalar(item, style)}${eolOf(
                source,
              )}`,
          )
          .join(''),
      ),
    );
  }

  return edits;
};

/** Put an inline value (`[]`, `{}`) in place of the block value of a pair. */
const collapse = (
  source: string,
  pair: Pair<Node, Node | null>,
  value: string,
): TextEdit[] => {
  const colon = afterColon(source, pair);
  const from = nextLine(source, colon);
  const to = lineAfter(source, pairEnd(pair));
  const [keyStart] = valueRange(pair.key);
  const column = keyStart - lineStart(source, keyStart) + DEFAULT_INDENT;
  return [
    { start: colon, end: colon, text: ` ${value}` },
    {
      start: from,
      end: to,
      text: commentsBetween(source, from, to, column),
    },
  ];
};

const editPair = (
  source: string,
  pair: Pair<Node, Node | null>,
  value: Exclude<YamlValue, undefined>,
): TextEdit[] => {
  const node = pair.value;

  if (Array.isArray(value) && isSeq<Node>(node) && !node.flow) {
    return value.length
      ? editList(source, node, value)
      : collapse(source, pair, '[]');
  }

  const text = Array.isArray(value)
    ? formatFlowList(value)
    : formatScalar(value, (node as Scalar | null)?.type);
  const range = node?.range ? valueRange(node) : undefined;

  if ((isMap(node) || isSeq(node)) && !node.flow) {
    return collapse(source, pair, text);
  }

  // `key:` without a value.
  if (!range || range[0] === range[1]) {
    const colon = afterColon(source, pair);
    return [{ start: colon, end: colon, text: ` ${text}` }];
  }

  // The text of a `|` or `>` value includes its last line break.
  const lineBreak = source[range[1] - 1] === '\n' ? eolOf(source) : '';
  return [{ start: range[0], end: range[1], text: `${text}${lineBreak}` }];
};

/** `key:` and `key: {}` are a section with no options yet. */
const isEmptySection = (node: Node | null) =>
  !node ||
  (isScalar(node) && node.value === null) ||
  (isMap(node) && !node.items.length);

const addOption = (
  source: string,
  document: Document,
  path: YamlPath,
  value: Exclude<YamlValue, undefined>,
): TextEdit[] => {
  const eol = eolOf(source);
  const root = document.contents as YAMLMap | null;

  if (!root?.items.length) {
    return [
      insertAt(
        source,
        source.length,
        formatNewOption(path, value, 0, DEFAULT_INDENT, eol),
      ),
    ];
  }

  const indent = indentOf(source, root);
  let map = root;
  let depth = 0;

  for (; depth < path.length - 1; depth++) {
    const pair = findPair(map, path[depth]);
    if (!pair) {
      break;
    }
    if (isEmptySection(pair.value)) {
      const colon = afterColon(source, pair);
      // The range of a missing value may start after the comment of the line.
      const [start, valueEnd] = pair.value?.range ?? [colon, colon];
      const end = start === valueEnd ? colon : valueEnd;
      const [keyStart] = valueRange(pair.key);
      const column = keyStart - lineStart(source, keyStart) + indent;
      return [
        { start: colon, end, text: '' },
        insertAt(
          source,
          nextLine(source, end),
          formatNewOption(path.slice(depth + 1), value, column, indent, eol),
        ),
      ];
    }
    map = pair.value as YAMLMap;
  }

  const [firstKey] = valueRange(map.items[0].key as Node);
  const column = firstKey - lineStart(source, firstKey);
  const lines = formatNewOption(path.slice(depth), value, column, indent, eol);
  const end = pairEnd(map.items.at(-1) as Pair<Node, Node | null>);

  return [
    insertAt(
      source,
      lineAfter(source, end),
      // The sections of the file are separated by an empty line.
      map === root ? `${eol}${lines}` : lines,
    ),
  ];
};

const removeOption = (
  source: string,
  document: Document,
  path: YamlPath,
): TextEdit[] => {
  const parentPath = path.slice(0, -1);
  const parent = document.getIn(parentPath) as YAMLMap;

  // A section that is left without options stays: for some of them, being in
  // the file is a setting by itself.
  if (parent.items.length === 1 && parentPath.length) {
    const grandparent = (
      parentPath.length > 1
        ? document.getIn(parentPath.slice(0, -1))
        : document.contents
    ) as YAMLMap;
    return collapse(
      source,
      findPair(grandparent, parentPath.at(-1) as string) as Pair<
        Node,
        Node | null
      >,
      '{}',
    );
  }

  const pair = findPair(parent, path.at(-1) as string) as Pair<
    Node,
    Node | null
  >;
  const [keyStart] = valueRange(pair.key);
  const from = lineStart(source, keyStart);
  const to = lineAfter(source, pairEnd(pair));
  return [
    {
      start: from,
      end: to,
      text: commentsBetween(source, from, to, keyStart - from),
    },
  ];
};

const expectedData = (
  data: Record<string, unknown>,
  path: YamlPath,
  value: YamlValue,
) => {
  const expected = cloneDeep(data);
  if (value === undefined) {
    unset(expected, path as string[]);
    return expected;
  }
  // `lodash.set` replaces what is not an object on the way, such as `key:`.
  return set(expected, path as string[], value);
};

const holds = (text: string, expected: Record<string, unknown>) =>
  readYamlError(text) === false && isEqual(parseYaml(text), expected);

/**
 * Change one option in the text of a YAML file and leave everything else as it
 * is: the comments, the order, the quotes and the empty lines.
 *
 * Writing the parsed document back would reformat the whole file, so the text
 * is edited in place. The result is parsed and compared with the expected data.
 * A layout the edit can't handle (such as `{a: 1, b: 2}` sections) goes through
 * the YAML library, which keeps the comments but may reformat the file.
 *
 * @param source Text without a YAML error.
 * @param value The new value, or `undefined` to take the option out of the file.
 */
export const setYamlValue = (
  source: string,
  path: YamlPath,
  value: YamlValue,
): string => {
  const document = parse(source);
  const data = (document.toJS() as Record<string, unknown> | null) ?? {};
  const exists = document.hasIn(path);

  if (value === undefined && !exists) {
    return source;
  }

  const expected = expectedData(data, path, value);

  try {
    let edits: TextEdit[];
    if (value === undefined) {
      edits = removeOption(source, document, path);
    } else if (exists) {
      const parent = (
        path.length > 1 ? document.getIn(path.slice(0, -1)) : document.contents
      ) as YAMLMap;
      edits = editPair(
        source,
        findPair(parent, path.at(-1) as string) as Pair<Node, Node | null>,
        value,
      );
    } else {
      edits = addOption(source, document, path, value);
    }

    const edited = applyTextEdits(source, edits);
    if (holds(edited, expected)) {
      return edited;
    }
  } catch {
    // An unusual layout: handled below.
  }

  if (value === undefined) {
    document.deleteIn(path);
  } else {
    // An empty section (`key:`) can't be written into: it is replaced.
    for (let depth = 1; depth < path.length; depth++) {
      const section = path.slice(0, depth);
      if (document.getIn(section) === null) {
        document.deleteIn(section);
      }
    }
    document.setIn(path, value);
  }
  return document.toString({ lineWidth: 0 });
};
