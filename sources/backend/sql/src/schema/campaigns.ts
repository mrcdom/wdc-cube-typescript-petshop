/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 1 (schema): the `campaigns` table.
 */
import { C, seq, idColumn } from './sql-helpers';

/** The statements of the `campaigns` table (sequence, table, indexes). */
export const campaigns: readonly string[] = [
  ...seq('campaigns'),
  `CREATE TABLE campaigns (
    ${idColumn('campaigns')},
    title text ${C} NOT NULL,
    title_pt text ${C},
    title_it text ${C},
    html text ${C} NOT NULL,
    html_pt text ${C},
    html_it text ${C},
    banner_id bigint,
    audience_filter text ${C} NOT NULL,
    recipient_ids jsonb NOT NULL,
    status text ${C} NOT NULL
  )`,
];
