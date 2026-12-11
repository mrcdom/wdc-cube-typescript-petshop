/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 1 (schema): the `visits` table.
 */
import { C, seq, idColumn } from './sql-helpers';

/** The statements of the `visits` table (sequence, table, indexes). */
export const visits: readonly string[] = [
  ...seq('visits'),
  `CREATE TABLE visits (
    ${idColumn('visits')},
    unit_id bigint NOT NULL REFERENCES units (id),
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
  `CREATE INDEX visits_unit_start ON visits (unit_id, start)`,
  `CREATE INDEX visits_pet ON visits (pet_id)`,
  `CREATE INDEX visits_professional ON visits (professional_id, start)`,
];
