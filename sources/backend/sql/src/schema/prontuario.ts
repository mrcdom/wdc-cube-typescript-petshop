/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `prontuario`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** Os comandos da tabela `prontuario` (sequência, tabela, índices). */
export const prontuario: readonly string[] = [
  ...seq('prontuario'),
  `CREATE TABLE prontuario (
    ${idColumn('prontuario')},
    pet_id bigint NOT NULL REFERENCES pets (id),
    date timestamp(0) NOT NULL,
    vet_id bigint NOT NULL,
    html text ${C} NOT NULL,
    html_pt text ${C},
    html_it text ${C},
    attachment_ids jsonb NOT NULL
  )`,
  `CREATE INDEX prontuario_pet ON prontuario (pet_id)`,
];
