/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `suppliers`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** Os comandos da tabela `suppliers` (sequência, tabela, índices). */
export const suppliers: readonly string[] = [
  ...seq('suppliers'),
  `CREATE TABLE suppliers (
    ${idColumn('suppliers')},
    name text ${C} NOT NULL,
    cnpj text ${C} NOT NULL,
    contacts jsonb NOT NULL,
    lead_days integer NOT NULL
  )`,
  `CREATE INDEX suppliers_cnpj ON suppliers (cnpj)`,
];
