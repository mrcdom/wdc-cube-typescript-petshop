/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The SQL schema (PostgreSQL), in versioned migrations: each one is a list of statements (one at a time: PGlite and
 * the `pg` extended protocol do not accept several statements with parameters), applied in one transaction by
 * `migrate`. The applied version is kept in `schema_migrations`.
 *
 * Decisions (see also `tables.ts`):
 *
 * - **One table per collection**, with one column per field; the numeric key is a `bigint` with its own sequence
 *   (`<table>_id_seq`); stock has a composite key (product × unit); species, a text key and a `pos` column
 *   (identity) that keeps the insertion order, the table order in memory.
 * - **Lists and nested objects in `jsonb`**, not in child tables: sale items and payments, visit events, cash
 *   register movements, weights, phones, contacts, category relations, prices per size... The core's criteria do not
 *   filter on any of their fields (the only criterion over a list, `users.unitId`, is a `jsonb_array_elements`), the
 *   services always read and write them with the whole record, and the order and format of the items come back
 *   intact. Child tables would only cost joins and rewrites.
 * - **Text `COLLATE "C"`**: sorts and compares by code point, like memory, whatever the server's locale.
 * - **Foreign keys** only where the core guarantees integrity before deleting (pets → customer, vaccines and medical
 *   notes → pet, visits → pet, stock → product, product → category and supplier, sales → customer and cash
 *   register...). Where memory leaves the reference orphaned (a user deleted with past visits, a product deleted with
 *   movements, a referral by a deleted customer), there is no foreign key. The password goes away with the user
 *   (`ON DELETE CASCADE`).
 * - **Indexes** on the fields the criteria filter on.
 * - **Files:** the record in `files`, the content in `file_contents` (`bytea`).
 * - **Demo control:** `demo_meta` (anchor, seed version, configuration) and `demo_change` (the rows changed after
 *   the load, per collection and key: the "journal size" of `/_demo/state`), maintained by statement-level triggers
 *   (with transition tables) that go silent during the load (`petshop.seeding = on`).
 */
import type { SqlExecutor } from 'wdc-framework-sql';
import { DEMO } from './schema/demo';
import { SCHEMA } from './schema/schema';

/** A migration: version, name and statements. */
export interface Migration {
  readonly version: number;
  readonly name: string;
  readonly statements: readonly string[];
}

/** The migrations, in order. */
export const MIGRATIONS: readonly Migration[] = [
  { version: 1, name: 'schema', statements: SCHEMA },
  { version: 2, name: 'demo control', statements: DEMO },
];

/** Key of the lock (`pg_advisory_xact_lock`) that serializes migration and loading across processes. */
export const SCHEMA_LOCK = 7_211_946;

/**
 * Applies the missing migrations. Runs in the current transaction (the caller opens one:
 * `TransactionService.required`), under the `SCHEMA_LOCK` lock, so two processes starting together do not migrate
 * twice. Returns the applied versions.
 */
export async function migrate(executor: SqlExecutor): Promise<number[]> {
  await executor.query(`SELECT pg_advisory_xact_lock(${SCHEMA_LOCK})`, []);
  await executor.query(
    `CREATE TABLE IF NOT EXISTS schema_migrations (version integer PRIMARY KEY, name text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())`,
    [],
  );
  const { rows } = await executor.query(`SELECT coalesce(max(version), 0) AS version FROM schema_migrations`, []);
  const current = Number(rows[0]?.['version'] ?? 0);
  const applied: number[] = [];
  for (const migration of MIGRATIONS) {
    if (migration.version <= current) continue;
    for (const statement of migration.statements) await executor.query(statement, []);
    await executor.query(`INSERT INTO schema_migrations (version, name) VALUES ($1, $2)`, [migration.version, migration.name]);
    applied.push(migration.version);
  }
  return applied;
}
