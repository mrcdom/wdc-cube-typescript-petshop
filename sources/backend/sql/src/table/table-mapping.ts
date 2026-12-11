/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * O mapeamento de uma coleção: as colunas (com as de tradução), a tabela tipada e a sequência.
 */
import { TRANSLATABLE, type CollectionName } from 'petshop-backend-domain';
import { Sequence } from 'wdc-framework-sql';
import type { CollectionDef } from '../collections/collection-def';
import type { ColumnSpec, ColumnType } from './column-spec';
import { PetshopTable, tableClass } from './petshop-table';

const snake = (field: string) => field.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

/** As colunas de uma coleção: as do registro e, logo depois de cada campo traduzível, as dos idiomas. */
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

/** O mapeamento de uma coleção. */
export interface TableMapping {
  readonly name: CollectionName;
  readonly specs: readonly ColumnSpec[];
  /** As colunas da chave primária. */
  readonly keys: readonly ColumnSpec[];
  /** Os campos que o registro pode ter (os das colunas). */
  readonly fields: ReadonlySet<string>;
  /** A tabela (sem apelido: a das escritas). */
  readonly table: PetshopTable;
  /** A tabela com um apelido (consultas). */
  as(alias: string): PetshopTable;
  /** A sequência da chave numérica (`<tabela>_id_seq`); `undefined` nas de chave textual ou composta. */
  readonly sequence: Sequence | undefined;
}

/** O mapeamento de uma coleção a partir do declarado. */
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
