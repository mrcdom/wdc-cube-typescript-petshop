/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `services`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** Os comandos da tabela `services` (sequência, tabela, índices). */
export const services: readonly string[] = [
  ...seq('services'),
  `CREATE TABLE services (
    ${idColumn('services')},
    category text ${C} NOT NULL,
    name text ${C} NOT NULL,
    name_pt text ${C},
    name_it text ${C},
    minutes integer NOT NULL,
    prices jsonb NOT NULL,
    color text ${C} NOT NULL
  )`,
];
