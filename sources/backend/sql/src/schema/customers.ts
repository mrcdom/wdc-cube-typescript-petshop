/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 1 (schema): the `customers` table and its child table `customer_phones`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** The statements of the `customers` table (sequence, table, indexes). */
export const customers: readonly string[] = [
  ...seq('customers'),
  `CREATE TABLE customers (
    ${idColumn('customers')},
    name text ${C} NOT NULL,
    cpf text ${C} NOT NULL,
    email text ${C} NOT NULL,
    cep text ${C} NOT NULL,
    address text ${C} NOT NULL,
    referred_by bigint,
    marketing boolean NOT NULL,
    balance integer NOT NULL,
    created_at timestamp(0) NOT NULL,
    unit_id bigint NOT NULL REFERENCES units (id)
  )`,
  `CREATE INDEX customers_unit ON customers (unit_id)`,
  `CREATE INDEX customers_cpf ON customers (cpf)`,
  `CREATE INDEX customers_email ON customers (email)`,
  `CREATE INDEX customers_referred_by ON customers (referred_by)`,
  `CREATE TABLE customer_phones (
    customer_id bigint NOT NULL REFERENCES customers (id),
    pos integer NOT NULL,
    phone text ${C} NOT NULL,
    PRIMARY KEY (customer_id, pos)
  )`,
];
