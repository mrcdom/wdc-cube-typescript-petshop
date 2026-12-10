/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `servicos`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** Os comandos da tabela `servicos` (sequência, tabela, índices). */
export const servicos: readonly string[] = [
  ...seq('servicos'),
  `CREATE TABLE servicos (
    ${idColumn('servicos')},
    category text ${C} NOT NULL,
    name text ${C} NOT NULL,
    name_pt text ${C},
    name_it text ${C},
    minutes integer NOT NULL,
    prices jsonb NOT NULL,
    color text ${C} NOT NULL
  )`,
];
