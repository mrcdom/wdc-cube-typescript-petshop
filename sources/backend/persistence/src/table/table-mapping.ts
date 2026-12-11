/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * A collection's mapping: the columns (with the translation ones) and the child tables of its lists, as the seed
 * loading writes them and the schema test checks them.
 */
import { CHILD_LISTS, TRANSLATABLE, type CollectionName } from 'petshop-backend-domain';
import { collatedValue } from './collated';
import type { CollectionDef } from '../collections/collection-def';
import type { ChildMapping, ColumnSpec, ColumnType } from './column-spec';

export const snake = (field: string) => field.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

function specOf(entry: string, keys: readonly string[]): ColumnSpec {
  const [field, kind] = entry.split(':') as [string, string];
  const optional = kind.endsWith('?');
  const type = kind.replace('?', '') as ColumnType;
  return { field, column: snake(field), type, ...(keys.includes(field) && { key: true }), ...(optional && { optional }) };
}

/** The child table of a list: the parent key, the position, the item's columns and the language ones. */
function childOf(name: CollectionName, field: string, def: CollectionDef): ChildMapping {
  const list = CHILD_LISTS[name]?.find((l) => l.field === field);
  const items = def.children?.[field];
  if (!list || !items) throw new Error(`${name}.${field}: child list without its declaration`);
  const parent = specOf(`${list.parent}:ref`, [list.parent]);
  const specs: ColumnSpec[] = [];
  for (const entry of items) {
    const spec = specOf(entry, []);
    specs.push(spec);
    if (list.translatable?.includes(spec.field)) {
      for (const suffix of ['pt', 'it']) specs.push({ field: `${spec.field}_${suffix}`, column: `${spec.column}_${suffix}`, type: spec.type, optional: true });
    }
  }
  return { list, parentColumn: parent.column, specs };
}

/** A collection's columns: the record's and, right after each translatable field, the language ones. */
function columnsOf(name: CollectionName, def: CollectionDef): ColumnSpec[] {
  const translatable = new Set((TRANSLATABLE[name] ?? []).filter((spec) => !spec.includes('[]')));
  const keys = def.keys ?? ['id'];
  const out: ColumnSpec[] = [];
  for (const entry of def.fields) {
    const spec = specOf(entry, keys);
    const child = spec.type === 'child' ? childOf(name, spec.field, def) : undefined;
    out.push(child ? { ...spec, child } : spec);
    const languages = translatable.has(spec.field) ? (['pt', 'it'] as const) : [];
    for (const suffix of languages) {
      out.push({ field: `${spec.field}_${suffix}`, column: `${spec.column}_${suffix}`, type: spec.type, optional: true, ...(child && { child, suffix }) });
    }
    // the stored sort keys and search texts of the field and of each of its languages
    for (const kind of def.collated?.[spec.field] ?? []) {
      for (const [field, column] of [[spec.field, spec.column], ...languages.map((l) => [`${spec.field}_${l}`, `${spec.column}_${l}`])] as const) {
        out.push({
          field: `${field}_${kind}`,
          column: `${column}_${kind}`,
          type: 'text',
          optional: true,
          derive: (record) => collatedValue(kind, record[field]),
        });
      }
    }
  }
  return out;
}

/** A collection's mapping. */
export interface TableMapping {
  readonly name: CollectionName;
  /** The record's fields: the columns and the child lists (`type: 'child'`). */
  readonly specs: readonly ColumnSpec[];
  /** The fields the record may have (those of the columns and the child lists). */
  readonly fields: ReadonlySet<string>;
  /** The child tables of the lists. */
  readonly children: readonly ChildMapping[];
  /** The key is a numeric id from the table's sequence (`<table>_id_seq`). */
  readonly sequenced: boolean;
}

/** A collection's mapping from its declaration. */
export function mapping(name: CollectionName, def: CollectionDef): TableMapping {
  const specs = columnsOf(name, def);
  const keys = specs.filter((s) => s.key);
  return {
    name,
    specs,
    fields: new Set(specs.map((s) => s.field)),
    children: [...new Set(specs.flatMap((s) => (s.child ? [s.child] : [])))],
    sequenced: keys.length === 1 && keys[0]!.type === 'id',
  };
}
