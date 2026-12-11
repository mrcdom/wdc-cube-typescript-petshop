/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 1 (schema): the `vaccines` table.
 */
import { C, seq, idColumn } from './sql-helpers';

/** The statements of the `vaccines` table (sequence, table, indexes). */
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
