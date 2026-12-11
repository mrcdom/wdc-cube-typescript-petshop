/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `breeds`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** Os comandos da tabela `breeds` (sequência, tabela, índices). */
export const breeds: readonly string[] = [
  ...seq('breeds'),
  `CREATE TABLE breeds (
    ${idColumn('breeds')},
    species_id text ${C} NOT NULL REFERENCES species (id),
    "group" text ${C} NOT NULL,
    group_pt text ${C},
    group_it text ${C},
    name text ${C} NOT NULL,
    name_pt text ${C},
    name_it text ${C},
    size text ${C}
  )`,
  `CREATE INDEX breeds_species ON breeds (species_id)`,
];
