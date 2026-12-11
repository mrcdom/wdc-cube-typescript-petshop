/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `sales`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** Os comandos da tabela `sales` (sequência, tabela, índices). */
export const sales: readonly string[] = [
  ...seq('sales'),
  `CREATE TABLE sales (
    ${idColumn('sales')},
    unit_id bigint NOT NULL REFERENCES units (id),
    cash_id bigint REFERENCES cash_registers (id),
    seller_id bigint NOT NULL,
    customer_id bigint REFERENCES customers (id),
    status text ${C} NOT NULL,
    items jsonb NOT NULL,
    payments jsonb NOT NULL,
    total integer NOT NULL,
    at timestamp(0) NOT NULL
  )`,
  `CREATE INDEX sales_unit_at ON sales (unit_id, at)`,
  `CREATE INDEX sales_at ON sales (at)`,
  `CREATE INDEX sales_cash ON sales (cash_id)`,
  `CREATE INDEX sales_customer ON sales (customer_id)`,
  `CREATE INDEX sales_status ON sales (status)`,
];
