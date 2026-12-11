/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The columns: logical type, specification and the SQL type of each type.
 */

/** Logical type of a column (decides reading, writing and the type in the batch load). */
export type ColumnType = 'id' | 'key' | 'ref' | 'int' | 'float' | 'text' | 'bool' | 'date' | 'ts' | 'json';

/** A column: the record field, the name and the type. */
export interface ColumnSpec {
  readonly field: string;
  readonly column: string;
  readonly type: ColumnType;
  /** Part of the primary key. */
  readonly key?: boolean;
  /** Optional record field: `NULL` comes back as absent (products' `line`; the translation columns). */
  readonly optional?: boolean;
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
};
