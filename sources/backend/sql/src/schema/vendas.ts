/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `vendas`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** Os comandos da tabela `vendas` (sequência, tabela, índices). */
export const vendas: readonly string[] = [
  ...seq('vendas'),
  `CREATE TABLE vendas (
    ${idColumn('vendas')},
    unit_id bigint NOT NULL REFERENCES unidades (id),
    cash_id bigint REFERENCES caixas (id),
    seller_id bigint NOT NULL,
    customer_id bigint REFERENCES tutores (id),
    status text ${C} NOT NULL,
    items jsonb NOT NULL,
    payments jsonb NOT NULL,
    total integer NOT NULL,
    at timestamp(0) NOT NULL
  )`,
  `CREATE INDEX vendas_unit_at ON vendas (unit_id, at)`,
  `CREATE INDEX vendas_at ON vendas (at)`,
  `CREATE INDEX vendas_cash ON vendas (cash_id)`,
  `CREATE INDEX vendas_customer ON vendas (customer_id)`,
  `CREATE INDEX vendas_status ON vendas (status)`,
];
