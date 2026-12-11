/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `passwords`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** Os comandos da tabela `passwords` (sequência, tabela, índices). */
export const passwords: readonly string[] = [
  ...seq('passwords'),
  `CREATE TABLE passwords (
    ${idColumn('passwords')} REFERENCES users (id) ON DELETE CASCADE,
    hash text ${C} NOT NULL
  )`,
];
