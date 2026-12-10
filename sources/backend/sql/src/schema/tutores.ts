/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `tutores`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** Os comandos da tabela `tutores` (sequência, tabela, índices). */
export const tutores: readonly string[] = [
  ...seq('tutores'),
  `CREATE TABLE tutores (
    ${idColumn('tutores')},
    name text ${C} NOT NULL,
    cpf text ${C} NOT NULL,
    phones jsonb NOT NULL,
    email text ${C} NOT NULL,
    cep text ${C} NOT NULL,
    address text ${C} NOT NULL,
    referred_by bigint,
    marketing boolean NOT NULL,
    balance integer NOT NULL,
    created_at timestamp(0) NOT NULL,
    unit_id bigint NOT NULL REFERENCES unidades (id)
  )`,
  `CREATE INDEX tutores_unit ON tutores (unit_id)`,
  `CREATE INDEX tutores_cpf ON tutores (cpf)`,
  `CREATE INDEX tutores_email ON tutores (email)`,
  `CREATE INDEX tutores_referred_by ON tutores (referred_by)`,
];
