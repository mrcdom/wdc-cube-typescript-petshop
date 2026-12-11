/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 1 (schema): the `categories` table and its child tables `category_attributes` and `category_relations`.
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
    name_it text ${C}
  )`,
  `CREATE INDEX categories_parent ON categories (parent_id)`,
  // the attributes are a translatable list: one row per position, the language columns may be empty where that
  // language's list is shorter
  `CREATE TABLE category_attributes (
    category_id bigint NOT NULL REFERENCES categories (id),
    pos integer NOT NULL,
    name text ${C},
    name_pt text ${C},
    name_it text ${C},
    PRIMARY KEY (category_id, pos)
  )`,
  `CREATE TABLE category_relations (
    category_id bigint NOT NULL REFERENCES categories (id),
    pos integer NOT NULL,
    kind text ${C} NOT NULL,
    target_id bigint NOT NULL,
    PRIMARY KEY (category_id, pos)
  )`,
];
