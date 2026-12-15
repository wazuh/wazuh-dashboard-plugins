/*
 * Wazuh app - Tests for the dashboard definitions
 * Copyright (C) 2015-2026 Wazuh, Inc.
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * Find more information about this on the LICENSE file.
 */
import fs from 'fs';
import path from 'path';

const findDefinitionFiles = (directory: string): string[] =>
  fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const entryPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      return findDefinitionFiles(entryPath);
    }

    return entry.name.endsWith('.ndjson') ? [entryPath] : [];
  });

interface DefinitionSavedObject {
  id: string;
  type: string;
  // Only visualizations have `visState`.
  attributes: { visState: string; [attribute: string]: unknown };
  references?: { id: string; name: string; type: string }[];
}

const definitionFiles = findDefinitionFiles(__dirname).map(file => ({
  file: path.relative(__dirname, file),
  savedObjects: fs
    .readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .filter(line => line.trim())
    .map(line => JSON.parse(line) as DefinitionSavedObject),
}));

const visualizations = definitionFiles.flatMap(({ savedObjects }) =>
  savedObjects.filter(({ type }) => type === 'visualization'),
);

// Attributes such as `visState` hold JSON strings: compare their content, not their formatting
// or the order of their keys.
const parseNested = (value: unknown): unknown => {
  if (typeof value === 'string' && /^\s*[[{]/.test(value)) {
    try {
      return parseNested(JSON.parse(value));
    } catch {
      return value;
    }
  }
  if (Array.isArray(value)) {
    return value.map(parseNested);
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, nested]) => [key, parseNested(nested)]),
    );
  }

  return value;
};

describe('Dashboard definitions', () => {
  it('finds the visualizations', () => {
    expect(visualizations.length).toBeGreaterThan(0);
  });

  // The files are provisioned one after another and each one overwrites the saved objects by
  // id: an id defined twice in different ways ends with the definition written last, and
  // holds the other one in between.
  it('defines a visualization the same way in every file that has it', () => {
    const definitionsById = new Map<string, Map<string, string[]>>();

    definitionFiles.forEach(({ file, savedObjects }) =>
      savedObjects
        .filter(({ type }) => type === 'visualization')
        .forEach(({ id, attributes, references = [] }) => {
          const definition = JSON.stringify(
            parseNested({ attributes, references }),
          );
          const definitions =
            definitionsById.get(id) ?? new Map<string, string[]>();

          definitions.set(definition, [
            ...(definitions.get(definition) ?? []),
            file,
          ]);
          definitionsById.set(id, definitions);
        }),
    );

    const conflicts = [...definitionsById]
      .filter(([, definitions]) => definitions.size > 1)
      .map(([id, definitions]) => ({ id, files: [...definitions.values()] }));

    expect(conflicts).toEqual([]);
  });

  it.each(
    definitionFiles.map(({ file, savedObjects }) => [file, savedObjects]),
  )(
    'file %s defines the saved objects its dashboard references',
    (_file, savedObjects) => {
      const missing = savedObjects
        .filter(({ type }) => type === 'dashboard')
        .flatMap(({ references = [] }) => references)
        .filter(
          ({ id, type }) =>
            type !== 'index-pattern' &&
            !savedObjects.some(
              savedObject => savedObject.id === id && savedObject.type === type,
            ),
        )
        .map(({ type, id }) => `${type}:${id}`);

      expect(missing).toEqual([]);
    },
  );

  // The legend of a chart with a single `Count` series only repeats the
  // metric name already shown by the value axis.
  it.each(visualizations.map(({ id, attributes }) => [id, attributes]))(
    'visualization %s has no legend with a single Count series',
    (_id, attributes) => {
      const { type, params, aggs } = JSON.parse(attributes.visState);

      if (
        !['area', 'histogram', 'horizontal_bar', 'line'].includes(type) ||
        !params?.addLegend
      ) {
        return;
      }

      const enabledAggs = aggs.filter(
        (agg: { enabled?: boolean }) => agg.enabled !== false,
      );
      const metrics = enabledAggs.filter(
        (agg: { schema: string }) => agg.schema === 'metric',
      );
      const hasGroup = enabledAggs.some(
        (agg: { schema: string }) => agg.schema === 'group',
      );
      const isLoneCount =
        metrics.length === 1 &&
        metrics[0].type === 'count' &&
        !metrics[0].params?.customLabel;

      expect(hasGroup || !isLoneCount).toBe(true);
    },
  );

  // A document carrying several values of a field (e.g. several compliance
  // requirements) falls in one bucket per value, so splitting twice by that
  // field counts it once per value inside each of its buckets.
  it.each(visualizations.map(({ id, attributes }) => [id, attributes]))(
    'visualization %s splits by each terms field once',
    (_id, attributes) => {
      const { aggs } = JSON.parse(attributes.visState);
      const termsFields = aggs
        .filter(
          (agg: { type: string; enabled?: boolean }) =>
            agg.type === 'terms' && agg.enabled !== false,
        )
        .map((agg: { params: { field: string } }) => agg.params.field);

      expect(termsFields).toEqual([...new Set(termsFields)]);
    },
  );
});
