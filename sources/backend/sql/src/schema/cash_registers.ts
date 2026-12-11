/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 1 (schema): the `cash_registers` table.
 */
import { seq, idColumn } from './sql-helpers';

/** The statements of the `cash_registers` table (sequence, table, indexes). */
export const cash_registers: readonly string[] = [
  ...seq('cash_registers'),
  `CREATE TABLE cash_registers (
    ${idColumn('cash_registers')},
    unit_id bigint NOT NULL REFERENCES units (id),
    date date NOT NULL,
    opening integer NOT NULL,
    movements jsonb NOT NULL,
    closing integer,
    difference integer
  )`,
  `CREATE INDEX cash_registers_unit_date ON cash_registers (unit_id, date)`,
];
