/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 1 (schema): the `species` table.
 */
import { C } from './sql-helpers';

/** The statements of the `species` table (sequence, table, indexes). */
export const species: readonly string[] = [
  `CREATE TABLE species (
    id text ${C} NOT NULL PRIMARY KEY,
    pos bigint GENERATED ALWAYS AS IDENTITY,
    name text ${C} NOT NULL,
    name_pt text ${C},
    name_it text ${C}
  )`,
];
