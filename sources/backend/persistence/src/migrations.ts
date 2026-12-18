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
 *   (identity) that keeps the insertion order.
 * - **Lists in child tables** (plan-repositories §6, the domain's `CHILD_LISTS`): sale items and payments, visit
 *   services and events, cash movements, customer phones, pet weights and photos, category attributes and relations,
 *   campaign recipients, user units, supplier contacts, purchase order items. One row per item, keyed by the parent
 *   and the position (`pos`, from 1). The other lists and nested objects (unit hours and holidays, service prices,
 *   product tags, medical note attachments) stay in `jsonb`: nothing filters on them and they are read whole.
 * - **Text `COLLATE "C"`**: sorts and compares by code point (as JavaScript does), whatever the server's locale.
 * - **Foreign keys** only where the core guarantees integrity before deleting (pets → customer, vaccines and medical
 *   notes → pet, visits → pet, stock → product, product → category and supplier, sales → customer and cash
 *   register...). Where the reference may stay orphaned (a user deleted with past visits, a product deleted with
 *   movements, a referral by a deleted customer), there is no foreign key. The password goes away with the user
 *   (`ON DELETE CASCADE`).
 * - **Indexes** on the fields the criteria filter on; the searched texts of the lists, by trigram indexes of the
 *   folded text (migration 5, `wdc_fold` and `pg_trgm`).
 * - **Files:** the record in `files`, the content in `file_contents` (`bytea`).
 * - **Demo control:** `demo_meta` (anchor, seed version, configuration) and `demo_change` (the rows changed after
 *   the load, per collection and key: the "journal size" of `/_demo/state`), maintained by statement-level triggers
 *   (with transition tables) that go silent during the load (`petshop.seeding = on`).
 * - **The search side's outbox:** `search_outbox` (migration 7), the keys the writes touched, written in their
 *   transaction and deleted once indexed (`base/search_outbox.ts`); the lease of the process indexing a row
 *   (`claimed_until`, migration 8).
 */
import { CHILD_TABLES } from 'petshop-backend-domain';
import type { SqlExecutor } from 'wdc-persistence-sql';
import { COLLATED_COLUMNS } from './schema/collated_columns';
import { DEMO } from './schema/demo';
import { foldedSearch } from './schema/folded_search';
import { GENERATED_SEARCH } from './schema/generated_search';
import { SCHEMA } from './schema/schema';
import { SEARCH_OUTBOX, SEARCH_OUTBOX_CLAIMS } from './schema/search_outbox';
import { STOCK_TOTALS } from './schema/stock_totals';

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
  { version: 3, name: 'collated columns', statements: COLLATED_COLUMNS },
  { version: 4, name: 'stock totals', statements: STOCK_TOTALS },
  {
    version: 5,
    name: 'folded search',
    // made only when the migration runs (see folded_search.ts)
    get statements() {
      return foldedSearch();
    },
  },
  { version: 6, name: 'generated search texts', statements: GENERATED_SEARCH },
  { version: 7, name: 'search outbox', statements: SEARCH_OUTBOX },
  { version: 8, name: 'search outbox claims', statements: SEARCH_OUTBOX_CLAIMS },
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
  if (current >= 1) {
    // migration 1 was rewritten when the lists moved to child tables: a database created before it cannot be migrated
    const { rows: tables } = await executor.query(`SELECT bool_and(to_regclass(t) IS NOT NULL) AS ok FROM unnest($1::text[]) t`, [
      CHILD_TABLES.map((child) => child.table),
    ]);
    if (!tables[0]?.['ok']) {
      throw new Error('petshop: database created with the old schema (lists in jsonb); drop it and create it again (docker compose down -v)');
    }
  }
  const applied: number[] = [];
  for (const migration of MIGRATIONS) {
    if (migration.version <= current) continue;
    for (const statement of migration.statements) await executor.query(statement, []);
    await executor.query(`INSERT INTO schema_migrations (version, name) VALUES ($1, $2)`, [migration.version, migration.name]);
    applied.push(migration.version);
  }
  return applied;
}
