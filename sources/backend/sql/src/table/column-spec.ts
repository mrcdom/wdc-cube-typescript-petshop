/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The columns: logical type, specification and the SQL type of each type.
 */
import type { ChildList } from 'petshop-backend-domain';
import type { PetshopTable } from './petshop-table';

/** Logical type of a column (decides reading, writing and the type in the batch load). */
export type ColumnType = 'id' | 'key' | 'ref' | 'int' | 'float' | 'text' | 'bool' | 'date' | 'ts' | 'json' | 'child';

/** A column: the record field, the name and the type. */
export interface ColumnSpec {
  readonly field: string;
  readonly column: string;
  readonly type: ColumnType;
  /** Part of the primary key. */
  readonly key?: boolean;
  /** Optional record field: `NULL` comes back as absent (products' `line`; the translation columns). */
  readonly optional?: boolean;
  /** A list stored in a child table (type `child`): not a column of this table (see `ChildMapping`). */
  readonly child?: ChildMapping;
  /** For a child list's language list (`attributes_pt`): the suffix. */
  readonly suffix?: 'pt' | 'it';
}

/** A list stored in a child table: the domain's declaration, the child table and its item columns. */
export interface ChildMapping {
  readonly list: ChildList;
  /** The child table (without alias). */
  readonly table: PetshopTable;
  /** The child table with an alias. */
  as(alias: string): PetshopTable;
  /** The parent key column of the child table (`customer_id`). */
  readonly parentColumn: string;
  /** The item columns (for a scalar list, the value's; then the language ones of translatable fields). */
  readonly specs: readonly ColumnSpec[];
}

/** SQL type of each logical type (the one for the batch load, `jsonb_to_recordset`). */
export const SQL_TYPE: Record<ColumnType, string> = {
  id: 'bigint',
  key: 'text',
  ref: 'bigint',
  int: 'integer',
  float: 'double precision',
  text: 'text',
  bool: 'boolean',
  date: 'date',
  ts: 'timestamp(0)',
  json: 'jsonb',
  child: 'jsonb',
};
