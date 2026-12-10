/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `categorias`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** Os comandos da tabela `categorias` (sequência, tabela, índices). */
export const categorias: readonly string[] = [
  ...seq('categorias'),
  `CREATE TABLE categorias (
    ${idColumn('categorias')},
    parent_id bigint,
    name text ${C} NOT NULL,
    name_pt text ${C},
    name_it text ${C},
    attributes jsonb NOT NULL,
    attributes_pt jsonb,
    attributes_it jsonb,
    relations jsonb NOT NULL
  )`,
  `CREATE INDEX categorias_parent ON categorias (parent_id)`,
];
