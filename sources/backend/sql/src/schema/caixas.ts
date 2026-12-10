/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `caixas`.
 */
import { seq, idColumn } from './sql-helpers';

/** Os comandos da tabela `caixas` (sequência, tabela, índices). */
export const caixas: readonly string[] = [
  ...seq('caixas'),
  `CREATE TABLE caixas (
    ${idColumn('caixas')},
    unit_id bigint NOT NULL REFERENCES unidades (id),
    date date NOT NULL,
    opening integer NOT NULL,
    movements jsonb NOT NULL,
    closing integer,
    difference integer
  )`,
  `CREATE INDEX caixas_unit_date ON caixas (unit_id, date)`,
];
