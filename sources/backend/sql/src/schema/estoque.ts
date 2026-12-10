/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `estoque`.
 */
import { C } from './sql-helpers';

/** Os comandos da tabela `estoque` (sequência, tabela, índices). */
export const estoque: readonly string[] = [
  `CREATE TABLE estoque (
    product_id bigint NOT NULL REFERENCES produtos (id),
    unit_id bigint NOT NULL REFERENCES unidades (id),
    quantity integer NOT NULL,
    minimum integer NOT NULL,
    batch text ${C} NOT NULL,
    expires date,
    PRIMARY KEY (product_id, unit_id)
  )`,
  `CREATE INDEX estoque_unit ON estoque (unit_id)`,
];
