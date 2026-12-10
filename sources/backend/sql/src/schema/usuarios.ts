/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `usuarios`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** Os comandos da tabela `usuarios` (sequência, tabela, índices). */
export const usuarios: readonly string[] = [
  ...seq('usuarios'),
  `CREATE TABLE usuarios (
    ${idColumn('usuarios')},
    name text ${C} NOT NULL,
    login text ${C} NOT NULL,
    profile text ${C} NOT NULL,
    unit_ids jsonb NOT NULL,
    initials text ${C} NOT NULL,
    hue integer NOT NULL
  )`,
  `CREATE INDEX usuarios_login ON usuarios (login)`,
];
