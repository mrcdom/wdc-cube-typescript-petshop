/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 1 (schema): the `users` table.
 */
import { C, seq, idColumn } from './sql-helpers';

/** The statements of the `users` table (sequence, table, indexes). */
export const users: readonly string[] = [
  ...seq('users'),
  `CREATE TABLE users (
    ${idColumn('users')},
    name text ${C} NOT NULL,
    login text ${C} NOT NULL,
    profile text ${C} NOT NULL,
    unit_ids jsonb NOT NULL,
    initials text ${C} NOT NULL,
    hue integer NOT NULL
  )`,
  `CREATE INDEX users_login ON users (login)`,
];
