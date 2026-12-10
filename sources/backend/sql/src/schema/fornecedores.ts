/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `fornecedores`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** Os comandos da tabela `fornecedores` (sequência, tabela, índices). */
export const fornecedores: readonly string[] = [
  ...seq('fornecedores'),
  `CREATE TABLE fornecedores (
    ${idColumn('fornecedores')},
    name text ${C} NOT NULL,
    cnpj text ${C} NOT NULL,
    contacts jsonb NOT NULL,
    lead_days integer NOT NULL
  )`,
  `CREATE INDEX fornecedores_cnpj ON fornecedores (cnpj)`,
];
