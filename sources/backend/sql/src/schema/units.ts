/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 1 (schema): the `units` table.
 */
import { C, seq, idColumn } from './sql-helpers';

/** The statements of the `units` table (sequence, table, indexes). */
export const units: readonly string[] = [
  ...seq('units'),
  `CREATE TABLE units (
    ${idColumn('units')},
    name text ${C} NOT NULL,
    city text ${C} NOT NULL,
    state text ${C} NOT NULL,
    lat double precision NOT NULL,
    long double precision NOT NULL,
    hours jsonb NOT NULL,
    holidays jsonb NOT NULL,
    monthly_goal integer NOT NULL
  )`,
];
