/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Migração 1 (esquema): a tabela `atendimentos`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** Os comandos da tabela `atendimentos` (sequência, tabela, índices). */
export const atendimentos: readonly string[] = [
  ...seq('atendimentos'),
  `CREATE TABLE atendimentos (
    ${idColumn('atendimentos')},
    unit_id bigint NOT NULL REFERENCES unidades (id),
    pet_id bigint NOT NULL REFERENCES pets (id),
    service_ids jsonb NOT NULL,
    professional_id bigint NOT NULL,
    start timestamp(0) NOT NULL,
    "end" timestamp(0) NOT NULL,
    status text ${C} NOT NULL,
    notes text ${C} NOT NULL,
    notes_pt text ${C},
    notes_it text ${C},
    events jsonb NOT NULL
  )`,
  `CREATE INDEX atendimentos_unit_start ON atendimentos (unit_id, start)`,
  `CREATE INDEX atendimentos_pet ON atendimentos (pet_id)`,
  `CREATE INDEX atendimentos_professional ON atendimentos (professional_id, start)`,
];
