/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `stock_levels`.
 */
import { C } from './sql-helpers';

/** Os comandos da tabela `stock_levels` (sequência, tabela, índices). */
export const stock_levels: readonly string[] = [
  `CREATE TABLE stock_levels (
    product_id bigint NOT NULL REFERENCES products (id),
    unit_id bigint NOT NULL REFERENCES units (id),
    quantity integer NOT NULL,
    minimum integer NOT NULL,
    batch text ${C} NOT NULL,
    expires date,
    PRIMARY KEY (product_id, unit_id)
  )`,
  `CREATE INDEX stock_levels_unit ON stock_levels (unit_id)`,
];
