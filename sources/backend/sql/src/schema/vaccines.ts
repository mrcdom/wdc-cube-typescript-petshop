/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `vaccines`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** Os comandos da tabela `vaccines` (sequência, tabela, índices). */
export const vaccines: readonly string[] = [
  ...seq('vaccines'),
  `CREATE TABLE vaccines (
    ${idColumn('vaccines')},
    pet_id bigint NOT NULL REFERENCES pets (id),
    name text ${C} NOT NULL,
    name_pt text ${C},
    name_it text ${C},
    date date NOT NULL,
    batch text ${C} NOT NULL,
    next date
  )`,
  `CREATE INDEX vaccines_pet ON vaccines (pet_id)`,
  `CREATE INDEX vaccines_next ON vaccines (next)`,
];
