/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * A linha guardada do `SqlRepository`: a conversão da linha lida, a condição da chave e a conferência dos campos
 * antes de gravar.
 */
import { InvalidRequestException } from 'wdc-framework-domain';
import { CriterionTranslator, type Condition, type SqlRow } from 'wdc-framework-sql';
import { fromColumn } from './column-values';
import type { PetshopTable, TableMapping } from './tables';

/** Uma linha guardada: o registro com as colunas de tradução (as nulas, e os opcionais nulos, ausentes). */
export type Stored = Record<string, unknown>;

/** A linha lida → o registro guardado. */
export function storedOf(map: TableMapping, row: SqlRow): Stored {
  const out: Stored = {};
  for (const spec of map.specs) {
    const value = fromColumn(spec, row[spec.column]);
    if (value === null && spec.optional) continue;
    out[spec.field] = value;
  }
  return out;
}

/** A condição da chave de um registro (ou da chave da interface). */
export function keyCondition(name: string, map: TableMapping, t: PetshopTable, source: Record<string, unknown>): Condition {
  const parts: Condition[] = [];
  for (const key of map.keys) {
    const value = source[key.field];
    if (value === undefined || value === null) throw new InvalidRequestException(`${name}: sem a chave (${key.field})`);
    parts.push(t.cols[key.column]!.eq(value));
  }
  return CriterionTranslator.and(parts);
}

/** Confere que todo campo do registro tem coluna. */
export function checkColumns(name: string, map: TableMapping, record: Record<string, unknown>): void {
  for (const field of Object.keys(record)) {
    if (!map.fields.has(field) && record[field] !== undefined) {
      throw new InvalidRequestException(`${name}: campo sem coluna: ${field}`);
    }
  }
}
