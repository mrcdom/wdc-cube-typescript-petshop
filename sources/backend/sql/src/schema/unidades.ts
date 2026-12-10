/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `unidades`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** Os comandos da tabela `unidades` (sequência, tabela, índices). */
export const unidades: readonly string[] = [
  ...seq('unidades'),
  `CREATE TABLE unidades (
    ${idColumn('unidades')},
    name text ${C} NOT NULL,
    city text ${C} NOT NULL,
    state text ${C} NOT NULL,
    lat double precision NOT NULL,
    long double precision NOT NULL,
    hours jsonb NOT NULL,
    holidays jsonb NOT NULL,
    monthly_goal integer NOT NULL
  )`,
];
