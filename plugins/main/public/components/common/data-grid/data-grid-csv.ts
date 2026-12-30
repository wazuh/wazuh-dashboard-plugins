// Resolves a column name in a row, also through nested objects and arrays. A key
// that literally contains the dots is used when its first segment is not a key.
const getValue = (value: unknown, path: string): unknown => {
  if (!value) {
    return null;
  }

  const dot = path.indexOf('.');
  const isNestedPath = dot >= 0 && typeof value === 'object';
  const key = path.slice(0, dot);
  const rest = path.slice(dot + 1);
  // Also valid for strings and arrays, `in` is only used on objects
  const record = value as Record<string, unknown>;

  if (isNestedPath && !(path in record)) {
    const child = record[key];
    return Array.isArray(child)
      ? child.map(item => getValue(item, rest))
      : getValue(child, rest);
  }

  if (Array.isArray(value)) {
    return value.map(item => getValue(item, path));
  }

  return isNestedPath && key in record
    ? getValue(record[key], rest)
    : record[path];
};

const escapeCell = (cell: string): string =>
  /[",\r\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell;

const formatValue = (value: unknown): string => {
  if (value === undefined || value === null) {
    return '';
  }

  return typeof value === 'object' && !(value instanceof Date)
    ? JSON.stringify(value)
    : String(value);
};

// Local because the platform's webpack cannot bundle json-2-csv 5.x for the
// browser. The output matches json-2-csv 3.x, except that column names with
// commas, quotes or line breaks are escaped once.
export const buildCsv = (
  rows: object[],
  fields: string[],
  titles: string[] = fields,
): string =>
  [
    titles,
    ...rows.map(row => fields.map(field => formatValue(getValue(row, field)))),
  ]
    .map(cells => cells.map(escapeCell).join(','))
    .join('\n');
