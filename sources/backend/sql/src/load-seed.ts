/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Loading the seed into the tables, in batches.
 */
import type { SeedData } from 'petshop-backend-domain';
import { quoteName, type SqlExecutor } from 'wdc-framework-sql';
import { LOAD_ORDER, SQL_TYPE, TABLES } from './tables';

/** Rows per statement in the batch load. */
const BATCH = 4000;

/**
 * Loads the seed into the tables (emptying them first), in the executor's current transaction: one
 * `INSERT ... SELECT` per batch, with the rows in a single JSON parameter (`jsonb_to_recordset`), the change triggers
 * silenced, the sequences set past the highest id, and the table statistics updated (`ANALYZE`).
 */
export async function loadSeed(executor: SqlExecutor, seed: SeedData): Promise<void> {
  await executor.query(`SELECT set_config('petshop.seeding', 'on', true)`, []);
  await executor.query(`TRUNCATE ${[...LOAD_ORDER, 'file_contents', 'demo_change'].join(', ')} RESTART IDENTITY CASCADE`, []);
  for (const name of LOAD_ORDER) {
    const { specs, sequence } = TABLES[name];
    const fields = new Set(specs.map((s) => s.field));
    const columns = specs.map((s) => quoteName(s.column)).join(', ');
    const definition = specs.map((s) => `${quoteName(s.column)} ${SQL_TYPE[s.type]}`).join(', ');
    const text = `INSERT INTO ${name} (${columns}) SELECT ${columns} FROM jsonb_to_recordset($1::jsonb) AS x(${definition})`;
    const records = seed[name] as unknown as Record<string, unknown>[];
    for (let start = 0; start < records.length; start += BATCH) {
      const rows = records.slice(start, start + BATCH).map((record) => {
        const row: Record<string, unknown> = {};
        for (const field of Object.keys(record)) if (!fields.has(field)) throw new Error(`${name}: seed field without a column: ${field}`);
        for (const spec of specs) row[spec.column] = record[spec.field] ?? null;
        return row;
      });
      await executor.query(text, [JSON.stringify(rows)]);
    }
    if (sequence) {
      await executor.query(`SELECT setval('${name}_id_seq', coalesce((SELECT max(id) FROM ${name}), 0) + 1, false)`, []);
    }
  }
  await executor.query(`SELECT set_config('petshop.seeding', 'off', true)`, []);
  // statistics right at load time: without them (until autovacuum runs), the planner does not use the indexes in
  // the per-row subqueries (the customer situation took seconds instead of tens of milliseconds)
  await executor.query(`ANALYZE ${LOAD_ORDER.join(', ')}`, []);
}
