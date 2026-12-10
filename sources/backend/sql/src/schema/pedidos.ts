/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `pedidos`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** Os comandos da tabela `pedidos` (sequência, tabela, índices). */
export const pedidos: readonly string[] = [
  ...seq('pedidos'),
  `CREATE TABLE pedidos (
    ${idColumn('pedidos')},
    supplier_id bigint NOT NULL REFERENCES fornecedores (id),
    unit_id bigint NOT NULL REFERENCES unidades (id),
    status text ${C} NOT NULL,
    items jsonb NOT NULL,
    created_at timestamp(0) NOT NULL
  )`,
  `CREATE INDEX pedidos_supplier ON pedidos (supplier_id)`,
  `CREATE INDEX pedidos_unit ON pedidos (unit_id)`,
];
