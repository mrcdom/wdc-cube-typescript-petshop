/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `senhas`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** Os comandos da tabela `senhas` (sequência, tabela, índices). */
export const senhas: readonly string[] = [
  ...seq('senhas'),
  `CREATE TABLE senhas (
    ${idColumn('senhas')} REFERENCES usuarios (id) ON DELETE CASCADE,
    hash text ${C} NOT NULL
  )`,
];
