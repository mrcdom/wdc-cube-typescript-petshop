/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `movimentos`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** Os comandos da tabela `movimentos` (sequência, tabela, índices). */
export const movimentos: readonly string[] = [
  ...seq('movimentos'),
  `CREATE TABLE movimentos (
    ${idColumn('movimentos')},
    product_id bigint NOT NULL,
    unit_id bigint NOT NULL REFERENCES unidades (id),
    kind text ${C} NOT NULL,
    quantity integer NOT NULL,
    at timestamp(0) NOT NULL,
    user_id bigint NOT NULL
  )`,
  `CREATE INDEX movimentos_product ON movimentos (product_id)`,
  `CREATE INDEX movimentos_unit_at ON movimentos (unit_id, at)`,
];
