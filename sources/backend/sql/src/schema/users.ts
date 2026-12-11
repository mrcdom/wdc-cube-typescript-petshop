/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `users`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** Os comandos da tabela `users` (sequência, tabela, índices). */
export const users: readonly string[] = [
  ...seq('users'),
  `CREATE TABLE users (
    ${idColumn('users')},
    name text ${C} NOT NULL,
    login text ${C} NOT NULL,
    profile text ${C} NOT NULL,
    unit_ids jsonb NOT NULL,
    initials text ${C} NOT NULL,
    hue integer NOT NULL
  )`,
  `CREATE INDEX users_login ON users (login)`,
];
