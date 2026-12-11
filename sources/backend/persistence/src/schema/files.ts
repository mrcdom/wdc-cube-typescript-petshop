/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 1 (schema): the `files` table.
 */
import { C, seq, idColumn } from './sql-helpers';

/** The statements of the `files` table (sequence, table, indexes). */
export const files: readonly string[] = [
  ...seq('files'),
  `CREATE TABLE files (
    ${idColumn('files')},
    name text ${C} NOT NULL,
    type text ${C} NOT NULL,
    size integer NOT NULL,
    created_at timestamp(0) NOT NULL,
    user_id bigint
  )`,
  `CREATE INDEX files_user ON files (user_id)`,
  `CREATE TABLE file_contents (
    id bigint NOT NULL PRIMARY KEY,
    type text ${C} NOT NULL,
    data bytea NOT NULL
  )`,
];
