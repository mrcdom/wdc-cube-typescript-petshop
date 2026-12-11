/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 1 (schema): the `suppliers` table and its child table `supplier_contacts`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** The statements of the `suppliers` table (sequence, table, indexes). */
export const suppliers: readonly string[] = [
  ...seq('suppliers'),
  `CREATE TABLE suppliers (
    ${idColumn('suppliers')},
    name text ${C} NOT NULL,
    cnpj text ${C} NOT NULL,
    lead_days integer NOT NULL
  )`,
  `CREATE INDEX suppliers_cnpj ON suppliers (cnpj)`,
  `CREATE TABLE supplier_contacts (
    supplier_id bigint NOT NULL REFERENCES suppliers (id),
    pos integer NOT NULL,
    name text ${C} NOT NULL,
    phone text ${C} NOT NULL,
    email text ${C} NOT NULL,
    PRIMARY KEY (supplier_id, pos)
  )`,
];
