/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `arquivos`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** Os comandos da tabela `arquivos` (sequência, tabela, índices). */
export const arquivos: readonly string[] = [
  ...seq('arquivos'),
  `CREATE TABLE arquivos (
    ${idColumn('arquivos')},
    name text ${C} NOT NULL,
    type text ${C} NOT NULL,
    size integer NOT NULL,
    created_at timestamp(0) NOT NULL,
    user_id bigint
  )`,
  `CREATE INDEX arquivos_user ON arquivos (user_id)`,
  `CREATE TABLE arquivos_conteudo (
    id bigint NOT NULL PRIMARY KEY,
    type text ${C} NOT NULL,
    data bytea NOT NULL
  )`,
];
