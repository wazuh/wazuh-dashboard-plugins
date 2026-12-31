/**
 * Conversion between the conditions of the form and the Lucene query of the monitor.
 *
 * All the conditions go in ONE query. Splitting them in one query each, joined by the trigger
 * (`query[name=a] && query[name=b]`), is not safe: when the monitor watches several findings
 * indices, a query with only a negation also matches the documents of the other indices, so an
 * "is not" condition is ignored and the response runs on findings it should skip.
 */
import type {
  Condition,
  ConditionMatch,
  Monitor,
  MonitorQuery,
} from '../types';

const escapePhrase = (value: string) => value.replace(/(["\\])/g, '\\$1');
const unescapeValue = (value: string) => value.replace(/\\(.)/g, '$1');
// Lucene reserves these outside of a phrase. A space would end the term.
const escapeTerm = (value: string) =>
  value.replace(/([+\-=&|!(){}[\]^"~*?:\\/\s])/g, '\\$1');

const toPositiveClause = ({ field, operator, values }: Condition): string => {
  if (operator === 'contains') {
    return `${field}:*${escapeTerm(values[0] ?? '')}*`;
  }
  const terms = values.map(value => `${field}:"${escapePhrase(value)}"`);
  return terms.length === 1 ? terms[0] : `(${terms.join(' OR ')})`;
};

const toClause = (condition: Condition): string =>
  condition.operator === 'is_not'
    ? `NOT (${toPositiveClause(condition)})`
    : toPositiveClause(condition);

export const isCompleteCondition = ({ field, values }: Condition): boolean =>
  Boolean(field) && values.some(value => value.trim() !== '');

/** Query that matches the findings that satisfy the conditions, for the monitor and the preview. */
export const buildQuery = (
  conditions: Condition[],
  match: ConditionMatch,
): string =>
  conditions
    .map(condition => `(${toClause(condition)})`)
    .join(match === 'any' ? ' OR ' : ' AND ');

/** Splits by a separator that is outside of quotes and parentheses. */
const splitTopLevel = (text: string, separator: string): string[] => {
  const parts: string[] = [];
  let depth = 0;
  let quoted = false;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '\\') {
      i++;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (!quoted && char === '(') {
      depth++;
    } else if (!quoted && char === ')') {
      depth--;
    } else if (!quoted && depth === 0 && text.startsWith(separator, i)) {
      parts.push(text.slice(start, i));
      start = i + separator.length;
      i = start - 1;
    }
  }
  parts.push(text.slice(start));
  return parts.map(part => part.trim());
};

/** Position of the parenthesis that closes the one that opens the text, or -1. */
const findClosing = (text: string): number => {
  let depth = 0;
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\\') {
      i++;
    } else if (text[i] === '"') {
      quoted = !quoted;
    } else if (!quoted && text[i] === '(') {
      depth++;
    } else if (!quoted && text[i] === ')') {
      depth--;
      if (depth === 0) {
        return i;
      }
    }
  }
  return -1;
};

const unwrap = (text: string): string => {
  const trimmed = text.trim();
  return trimmed.startsWith('(') && findClosing(trimmed) === trimmed.length - 1
    ? unwrap(trimmed.slice(1, -1))
    : trimmed;
};

const PHRASE = /^([\w.@-]+):"((?:[^"\\]|\\.)*)"$/;
const CONTAINS = /^([\w.@-]+):\*((?:[^\\\s*?"():]|\\.)+)\*$/;

const parsePositive = (text: string): Condition | null => {
  const clause = unwrap(text);
  const contains = CONTAINS.exec(clause);
  if (contains) {
    return {
      field: contains[1],
      operator: 'contains',
      values: [unescapeValue(contains[2])],
    };
  }
  const phrases = splitTopLevel(clause, ' OR ').map(term => PHRASE.exec(term));
  if (phrases.some(phrase => !phrase || phrase[1] !== phrases[0]?.[1])) {
    return null;
  }
  return {
    field: (phrases[0] as RegExpExecArray)[1],
    operator: 'is',
    values: phrases.map(phrase =>
      unescapeValue((phrase as RegExpExecArray)[2]),
    ),
  };
};

const parseClause = (text: string): Condition | null => {
  const clause = unwrap(text);
  if (!clause.startsWith('NOT ')) {
    return parsePositive(clause);
  }
  const negated = parsePositive(clause.slice('NOT '.length));
  // "Does not contain" has no operator in the form.
  return negated?.operator === 'is' ? { ...negated, operator: 'is_not' } : null;
};

export interface ParsedConditions {
  match: ConditionMatch;
  conditions: Condition[];
}

const parseClauses = (
  clauses: string[],
  match: ConditionMatch,
): ParsedConditions | null => {
  const conditions = clauses.map(parseClause);
  return conditions.every(Boolean)
    ? { match, conditions: conditions as Condition[] }
    : null;
};

/** Reads a query back. Null when it says something that the form cannot. */
export const parseQuery = (query: string): ParsedConditions | null => {
  const text = query.trim();
  const all = splitTopLevel(text, ' AND ');
  if (all.length > 1) {
    return parseClauses(all, 'all');
  }
  // `(a) OR (b)` are two conditions, `(a OR b)` is one with two values.
  const any = splitTopLevel(text, ' OR ');
  return any.length > 1
    ? parseClauses(any, 'any')
    : parseClauses([text], 'all');
};

const QUERY_REFERENCE = /^query\[name=([^\]]+)\]$/;

/**
 * Reads the conditions of a monitor: the single query this app writes, or the one query per
 * condition of the visual editor of Alerting. Null when the form cannot represent them.
 */
export const parseMonitorConditions = (
  queries: MonitorQuery[],
  triggerSource: string,
): ParsedConditions | null => {
  const source = triggerSource.trim();
  const usesAnd = source.includes('&&');
  const usesOr = source.includes('||');
  if (usesAnd && usesOr) {
    return null;
  }
  const names = source
    .split(usesOr ? '||' : '&&')
    .map(reference => QUERY_REFERENCE.exec(reference.trim())?.[1]);
  const referenced = names.map(name =>
    queries.find(query => query.name === name),
  );
  if (
    referenced.some(query => !query) ||
    new Set(names).size !== queries.length
  ) {
    return null;
  }
  if (referenced.length === 1) {
    return parseQuery((referenced[0] as MonitorQuery).query);
  }
  return parseClauses(
    referenced.map(query => (query as MonitorQuery).query),
    usesOr ? 'any' : 'all',
  );
};

/** The queries and trigger condition of a monitor, if it has the expected shape. */
export const getMonitorInput = (monitor: Monitor) =>
  monitor.inputs?.length === 1 ? monitor.inputs[0].doc_level_input : undefined;
