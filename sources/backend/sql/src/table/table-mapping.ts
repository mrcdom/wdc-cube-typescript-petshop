/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * A collection's mapping: the columns (with the translation ones), the typed table and the sequence.
 */
import { TRANSLATABLE, type CollectionName } from 'petshop-backend-domain';
import { Sequence } from 'wdc-framework-sql';
import type { CollectionDef } from '../collections/collection-def';
import type { ColumnSpec, ColumnType } from './column-spec';
import { PetshopTable, tableClass } from './petshop-table';

const snake = (field: string) => field.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

/** A collection's columns: the record's and, right after each translatable field, the language ones. */
function columnsOf(name: CollectionName, def: CollectionDef): ColumnSpec[] {
  const translatable = new Set((TRANSLATABLE[name] ?? []).filter((spec) => !spec.includes('[]')));
  const keys = def.keys ?? ['id'];
  const out: ColumnSpec[] = [];
  for (const entry of def.fields) {
    const [field, kind] = entry.split(':') as [string, string];
    const optional = kind.endsWith('?');
    const type = kind.replace('?', '') as ColumnType;
    out.push({ field, column: snake(field), type, ...(keys.includes(field) && { key: true }), ...(optional && { optional }) });
    if (translatable.has(field)) {
      for (const suffix of ['pt', 'it']) out.push({ field: `${field}_${suffix}`, column: `${snake(field)}_${suffix}`, type, optional: true });
    }
  }
  return out;
}

/** A collection's mapping. */
export interface TableMapping {
  readonly name: CollectionName;
  readonly specs: readonly ColumnSpec[];
  /** The primary key columns. */
  readonly keys: readonly ColumnSpec[];
  /** The fields the record may have (those of the columns). */
  readonly fields: ReadonlySet<string>;
  /** The table (without alias: the one for writes). */
  readonly table: PetshopTable;
  /** The table with an alias (queries). */
  as(alias: string): PetshopTable;
  /** The numeric key's sequence (`<table>_id_seq`); `undefined` for text or composite keys. */
  readonly sequence: Sequence | undefined;
}

/** A collection's mapping from its declaration. */
export function mapping(name: CollectionName, def: CollectionDef): TableMapping {
  const specs = columnsOf(name, def);
  const Class = tableClass(name, specs);
  const keys = specs.filter((s) => s.key);
  const table = new Class();
  return {
    name,
    specs,
    keys,
    fields: new Set(specs.map((s) => s.field)),
    table,
    as: (alias) => new Class(alias),
    sequence: keys.length === 1 && keys[0]!.type === 'id' ? new Sequence(`${name}_id_seq`) : undefined,
  };
}
