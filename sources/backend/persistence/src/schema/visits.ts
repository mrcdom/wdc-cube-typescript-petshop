/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 1 (schema): the `visits` table and its child tables `visit_services` and `visit_events`.
 */
import { C, seq, idColumn } from './sql-helpers';

/** The statements of the `visits` table (sequence, table, indexes). */
export const visits: readonly string[] = [
  ...seq('visits'),
  `CREATE TABLE visits (
    ${idColumn('visits')},
    unit_id bigint NOT NULL REFERENCES units (id),
    pet_id bigint NOT NULL REFERENCES pets (id),
    professional_id bigint NOT NULL,
    start timestamp(0) NOT NULL,
    "end" timestamp(0) NOT NULL,
    status text ${C} NOT NULL,
    notes text ${C} NOT NULL,
    notes_pt text ${C},
    notes_it text ${C}
  )`,
  `CREATE INDEX visits_unit_start ON visits (unit_id, start)`,
  `CREATE INDEX visits_pet ON visits (pet_id)`,
  `CREATE INDEX visits_professional ON visits (professional_id, start)`,
  `CREATE TABLE visit_services (
    visit_id bigint NOT NULL REFERENCES visits (id),
    pos integer NOT NULL,
    service_id bigint NOT NULL,
    PRIMARY KEY (visit_id, pos)
  )`,
  `CREATE INDEX visit_services_service ON visit_services (service_id)`,
  `CREATE TABLE visit_events (
    visit_id bigint NOT NULL REFERENCES visits (id),
    pos integer NOT NULL,
    at timestamp(0) NOT NULL,
    status text ${C} NOT NULL,
    user_id bigint NOT NULL,
    note text ${C} NOT NULL,
    note_pt text ${C},
    note_it text ${C},
    PRIMARY KEY (visit_id, pos)
  )`,
];
