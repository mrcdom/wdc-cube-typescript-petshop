/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 1 (schema): the `categories` table.
 */
import { C, seq, idColumn } from './sql-helpers';

/** The statements of the `categories` table (sequence, table, indexes). */
export const categories: readonly string[] = [
  ...seq('categories'),
  `CREATE TABLE categories (
    ${idColumn('categories')},
    parent_id bigint,
    name text ${C} NOT NULL,
    name_pt text ${C},
    name_it text ${C},
    attributes jsonb NOT NULL,
    attributes_pt jsonb,
    attributes_it jsonb,
    relations jsonb NOT NULL
  )`,
  `CREATE INDEX categories_parent ON categories (parent_id)`,
];
