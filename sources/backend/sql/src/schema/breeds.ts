/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 1 (schema): the `breeds` table.
 */
import { C, seq, idColumn } from './sql-helpers';

/** The statements of the `breeds` table (sequence, table, indexes). */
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
