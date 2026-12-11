/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `species`.
 */
import { C } from './sql-helpers';

/** Os comandos da tabela `species` (sequência, tabela, índices). */
export const species: readonly string[] = [
  `CREATE TABLE species (
    id text ${C} NOT NULL PRIMARY KEY,
    pos bigint GENERATED ALWAYS AS IDENTITY,
    name text ${C} NOT NULL,
    name_pt text ${C},
    name_it text ${C}
  )`,
];
