/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 1 (schema): the `cash_registers` table and its child table `cash_movements`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** The statements of the `cash_registers` table (sequence, table, indexes). */
export const cash_registers: readonly string[] = [
  ...seq('cash_registers'),
  `CREATE TABLE cash_registers (
    ${idColumn('cash_registers')},
    unit_id bigint NOT NULL REFERENCES units (id),
    date date NOT NULL,
    opening integer NOT NULL,
    closing integer,
    difference integer
  )`,
  `CREATE INDEX cash_registers_unit_date ON cash_registers (unit_id, date)`,
  `CREATE TABLE cash_movements (
    cash_register_id bigint NOT NULL REFERENCES cash_registers (id),
    pos integer NOT NULL,
    kind text ${C} NOT NULL,
    amount integer NOT NULL,
    at timestamp(0) NOT NULL,
    note text ${C} NOT NULL,
    note_pt text ${C},
    note_it text ${C},
    PRIMARY KEY (cash_register_id, pos)
  )`,
];
