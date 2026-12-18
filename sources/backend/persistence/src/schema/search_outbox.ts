/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 7 (search outbox): `search_outbox`, the keys the writes touched for the search side, written in the
 * writes' own transaction (`SearchOutbox`) — so a rolled-back write leaves none, and a committed one is never lost: after
 * the commit they are indexed and their rows deleted; a failure leaves them, with the attempts counted and the next one
 * put off (`due_at`, a backoff), and they are retried then and at the next start, also by another process over the
 * same database.
 *
 * One row per report and key (a key reported twice is two rows, indexed once): no unique key, so a write never waits for
 * another transaction's row, and a row reported while its key was being indexed stays for the next drain — the drain
 * deletes only the rows it read.
 *
 * Migration 8 (search outbox claims): `claimed_until`, the lease of the process indexing a row — so two servers over
 * one database never index the same row together. A drain claims the rows free (no lease, or an expired one) with
 * `FOR UPDATE SKIP LOCKED`, indexes them and deletes them; a failure releases them (`claimed_until` back to null), and a
 * process that stopped mid-drain leaves a lease that expires.
 */
import { C } from './sql-helpers';

/** The statements of migration 7. */
export const SEARCH_OUTBOX: readonly string[] = [
  `CREATE TABLE search_outbox (
     id bigserial PRIMARY KEY,
     collection text ${C} NOT NULL,
     key text ${C} NOT NULL,
     attempts integer NOT NULL DEFAULT 0,
     due_at timestamptz NOT NULL DEFAULT now(),
     error text
   )`,
  `CREATE INDEX search_outbox_due ON search_outbox (due_at, id)`,
];

/** The statements of migration 8. */
export const SEARCH_OUTBOX_CLAIMS: readonly string[] = [`ALTER TABLE search_outbox ADD COLUMN claimed_until timestamptz`];
