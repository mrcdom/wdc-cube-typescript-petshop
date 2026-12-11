/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `categories`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** Os comandos da tabela `categories` (sequência, tabela, índices). */
export const categories: readonly string[] = [
  ...seq('categories'),
  `CREATE TABLE categories (
    ${idColumn('categories')},
    parent_id bigint,
    name text ${C} NOT NULL,
    name_pt text ${C},
    name_it text ${C},
    attributes jsonb NOT NULL,
    attributes_pt jsonb,
    attributes_it jsonb,
    relations jsonb NOT NULL
  )`,
  `CREATE INDEX categories_parent ON categories (parent_id)`,
];
