/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 1 (schema): the `services` table.
 */
import { C, seq, idColumn } from './sql-helpers';

/** The statements of the `services` table (sequence, table, indexes). */
export const services: readonly string[] = [
  ...seq('services'),
  `CREATE TABLE services (
    ${idColumn('services')},
    category text ${C} NOT NULL,
    name text ${C} NOT NULL,
    name_pt text ${C},
    name_it text ${C},
    minutes integer NOT NULL,
    prices jsonb NOT NULL,
    color text ${C} NOT NULL
  )`,
];
