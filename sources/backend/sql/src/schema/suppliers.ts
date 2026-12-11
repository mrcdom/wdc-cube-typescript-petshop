/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 1 (schema): the `suppliers` table.
 */
import { C, seq, idColumn } from './sql-helpers';

/** The statements of the `suppliers` table (sequence, table, indexes). */
export const suppliers: readonly string[] = [
  ...seq('suppliers'),
  `CREATE TABLE suppliers (
    ${idColumn('suppliers')},
    name text ${C} NOT NULL,
    cnpj text ${C} NOT NULL,
    contacts jsonb NOT NULL,
    lead_days integer NOT NULL
  )`,
  `CREATE INDEX suppliers_cnpj ON suppliers (cnpj)`,
];
