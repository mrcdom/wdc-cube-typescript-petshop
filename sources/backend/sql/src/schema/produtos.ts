/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `produtos`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** Os comandos da tabela `produtos` (sequência, tabela, índices). */
export const produtos: readonly string[] = [
  ...seq('produtos'),
  `CREATE TABLE produtos (
    ${idColumn('produtos')},
    sku text ${C} NOT NULL,
    ean text ${C} NOT NULL,
    name text ${C} NOT NULL,
    name_pt text ${C},
    name_it text ${C},
    line text ${C},
    line_pt text ${C},
    line_it text ${C},
    category_id bigint NOT NULL REFERENCES categorias (id),
    tags jsonb NOT NULL,
    price integer NOT NULL,
    cost integer NOT NULL,
    supplier_id bigint NOT NULL REFERENCES fornecedores (id),
    active boolean NOT NULL
  )`,
  `CREATE INDEX produtos_category ON produtos (category_id)`,
  `CREATE INDEX produtos_supplier ON produtos (supplier_id)`,
  `CREATE INDEX produtos_sku ON produtos (sku)`,
  `CREATE INDEX produtos_ean ON produtos (ean)`,
];
