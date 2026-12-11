/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 1 (schema): the `passwords` table.
 */
import { C, seq, idColumn } from './sql-helpers';

/** The statements of the `passwords` table (sequence, table, indexes). */
export const passwords: readonly string[] = [
  ...seq('passwords'),
  `CREATE TABLE passwords (
    ${idColumn('passwords')} REFERENCES users (id) ON DELETE CASCADE,
    hash text ${C} NOT NULL
  )`,
];
