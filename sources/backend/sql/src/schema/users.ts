/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 1 (schema): the `users` table and its child table `user_units`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** The statements of the `users` table and its units (sequence, table, indexes). */
export const users: readonly string[] = [
  ...seq('users'),
  `CREATE TABLE users (
    ${idColumn('users')},
    name text ${C} NOT NULL,
    login text ${C} NOT NULL,
    profile text ${C} NOT NULL,
    initials text ${C} NOT NULL,
    hue integer NOT NULL
  )`,
  `CREATE INDEX users_login ON users (login)`,
  // the user's units, in order (plan-repositories §6)
  `CREATE TABLE user_units (
    user_id bigint NOT NULL REFERENCES users (id),
    pos integer NOT NULL,
    unit_id bigint NOT NULL,
    PRIMARY KEY (user_id, pos)
  )`,
  `CREATE INDEX user_units_unit ON user_units (unit_id)`,
];
