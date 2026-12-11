/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `units`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** Os comandos da tabela `units` (sequência, tabela, índices). */
export const units: readonly string[] = [
  ...seq('units'),
  `CREATE TABLE units (
    ${idColumn('units')},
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
