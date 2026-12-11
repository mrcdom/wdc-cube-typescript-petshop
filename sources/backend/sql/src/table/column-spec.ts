/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * As colunas: tipo lógico, especificação e o tipo SQL de cada tipo.
 */

/** Tipo lógico de uma coluna (decide a leitura, a gravação e o tipo na carga em lote). */
export type ColumnType = 'id' | 'key' | 'ref' | 'int' | 'float' | 'text' | 'bool' | 'date' | 'ts' | 'json';

/** Uma coluna: o campo do registro, o nome e o tipo. */
export interface ColumnSpec {
  readonly field: string;
  readonly column: string;
  readonly type: ColumnType;
  /** Faz parte da chave primária. */
  readonly key?: boolean;
  /** Campo opcional do registro: `NULL` volta como ausente (`line` dos produtos; as colunas de tradução). */
  readonly optional?: boolean;
}

/** Tipo SQL de cada tipo lógico (o da carga em lote, `jsonb_to_recordset`). */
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
