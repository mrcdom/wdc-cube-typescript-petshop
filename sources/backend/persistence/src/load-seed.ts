/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Loading the seed into the tables, in batches.
 *
 * This is the documented bulk path (plan-repositories, phase 1): the seed goes straight to the tables, one
 * `INSERT ... SELECT` per batch of rows, instead of through each repository's `insert`. The repositories write row by
 * row (one statement per record and per child list); for the ~300 thousand rows of the seed that is tens of thousands
 * of round trips, against a few dozen here (see the measurements in docs/plan-repositories.md). The stored rows are
 * the same: the translation columns as the seed writes them, the lists split into their child tables.
 */
import { childRowsOf, type ChildRow, type SeedData } from 'petshop-backend-domain';
import type { SqlExecutor } from 'wdc-persistence-sql';
import { bulkInsertText, bulkRows, childColumns } from './table/child-rows';
import { FILL_STOCK_TOTALS } from './schema/stock_totals';
import { LOAD_ORDER, TABLE_NAMES, TABLES } from './tables';

/** Rows per statement in the batch load. */
const BATCH = 4000;

/**
 * Loads the seed into the tables (emptying them first), in the executor's current transaction: one
 * `INSERT ... SELECT` per batch, with the rows in a single JSON parameter (`jsonb_to_recordset`), the change triggers
 * silenced, the sequences set past the highest id, the products' stock totals filled, and the table statistics
 * updated (`ANALYZE`).
 */
export async function loadSeed(executor: SqlExecutor, seed: SeedData): Promise<void> {
  await executor.query(`SELECT set_config('petshop.seeding', 'on', true)`, []);
  await executor.query(`TRUNCATE ${[...TABLE_NAMES, 'file_contents', 'demo_change', 'search_outbox'].join(', ')} RESTART IDENTITY CASCADE`, []);
  const batches = async (table: string, specs: Parameters<typeof bulkRows>[0], rows: readonly Record<string, unknown>[]) => {
    const text = bulkInsertText(table, specs);
    for (let start = 0; start < rows.length; start += BATCH) {
      await executor.query(text, [JSON.stringify(bulkRows(specs, rows.slice(start, start + BATCH)))]);
    }
  };
  for (const name of LOAD_ORDER) {
    const { specs, fields, children, sequenced } = TABLES[name];
    const records = seed[name] as unknown as Record<string, unknown>[];
    for (const record of records) {
      for (const field of Object.keys(record)) if (!fields.has(field)) throw new Error(`${name}: seed field without a column: ${field}`);
    }
    await batches(
      name,
      specs.filter((s) => !s.child),
      records,
    );
    for (const child of children) {
      const rows: ChildRow[] = [];
      for (const record of records) rows.push(...childRowsOf(child.list, record['id'], record));
      await batches(child.list.table, childColumns(child), rows);
    }
    if (sequenced) {
      await executor.query(`SELECT setval('${name}_id_seq', coalesce((SELECT max(id) FROM ${name}), 0) + 1, false)`, []);
    }
  }
  // the products' stored stock totals, from the loaded levels (the repositories keep them from then on)
  await executor.query(FILL_STOCK_TOTALS, []);
  await executor.query(`SELECT set_config('petshop.seeding', 'off', true)`, []);
  // statistics right at load time: without them (until autovacuum runs), the planner does not use the indexes in
  // the per-row subqueries (the customer situation took seconds instead of tens of milliseconds)
  await executor.query(`ANALYZE ${TABLE_NAMES.join(', ')}`, []);
}
