/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `especies`.
 */
import { C } from './sql-helpers';

/** Os comandos da tabela `especies` (sequência, tabela, índices). */
export const especies: readonly string[] = [
  `CREATE TABLE especies (
    id text ${C} NOT NULL PRIMARY KEY,
    pos bigint GENERATED ALWAYS AS IDENTITY,
    name text ${C} NOT NULL,
    name_pt text ${C},
    name_it text ${C}
  )`,
];
