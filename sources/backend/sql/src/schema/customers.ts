/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `customers`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** Os comandos da tabela `customers` (sequência, tabela, índices). */
export const customers: readonly string[] = [
  ...seq('customers'),
  `CREATE TABLE customers (
    ${idColumn('customers')},
    name text ${C} NOT NULL,
    cpf text ${C} NOT NULL,
    phones jsonb NOT NULL,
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
];
