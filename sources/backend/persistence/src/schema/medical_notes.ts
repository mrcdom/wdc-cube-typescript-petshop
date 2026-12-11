/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 1 (schema): the `medical_notes` table.
 */
import { C, seq, idColumn } from './sql-helpers';

/** The statements of the `medical_notes` table (sequence, table, indexes). */
export const medical_notes: readonly string[] = [
  ...seq('medical_notes'),
  `CREATE TABLE medical_notes (
    ${idColumn('medical_notes')},
    pet_id bigint NOT NULL REFERENCES pets (id),
    date timestamp(0) NOT NULL,
    vet_id bigint NOT NULL,
    html text ${C} NOT NULL,
    html_pt text ${C},
    html_it text ${C},
    attachment_ids jsonb NOT NULL
  )`,
  `CREATE INDEX medical_notes_pet ON medical_notes (pet_id)`,
];
