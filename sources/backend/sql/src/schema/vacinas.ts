/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `vacinas`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** Os comandos da tabela `vacinas` (sequência, tabela, índices). */
export const vacinas: readonly string[] = [
  ...seq('vacinas'),
  `CREATE TABLE vacinas (
    ${idColumn('vacinas')},
    pet_id bigint NOT NULL REFERENCES pets (id),
    name text ${C} NOT NULL,
    name_pt text ${C},
    name_it text ${C},
    date date NOT NULL,
    batch text ${C} NOT NULL,
    next date
  )`,
  `CREATE INDEX vacinas_pet ON vacinas (pet_id)`,
  `CREATE INDEX vacinas_next ON vacinas (next)`,
];
