/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `cash_registers`.
 */
import { seq, idColumn } from './sql-helpers';

/** Os comandos da tabela `cash_registers` (sequência, tabela, índices). */
export const cash_registers: readonly string[] = [
  ...seq('cash_registers'),
  `CREATE TABLE cash_registers (
    ${idColumn('cash_registers')},
    unit_id bigint NOT NULL REFERENCES units (id),
    date date NOT NULL,
    opening integer NOT NULL,
    movements jsonb NOT NULL,
    closing integer,
    difference integer
  )`,
  `CREATE INDEX cash_registers_unit_date ON cash_registers (unit_id, date)`,
];
