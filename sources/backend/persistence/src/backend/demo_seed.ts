/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The demo's seed and state over SQL: at startup the migrations and, with an empty database (or a seed of another
 * version), the core's seed loaded (`bootDemo`); the anchor's seed generated and loaded, its state stored in
 * `demo_meta` (`seedDemo`: also a restore's, in its transaction).
 */
import { DEFAULT_CONFIG, type DemoConfig, type DemoState } from 'petshop-backend-domain';
import { generate, SEED_VERSION } from 'petshop-backend-seed';
import type { TransactionService } from 'wdc-persistence-domain';
import { insertInto, select, sql, type SqlExecutor } from 'wdc-persistence-sql';
import { EN_DEMO_META } from '../demo/en_demo_meta';
import { loadSeed } from '../load-seed';
import { migrate } from '../migrations';

/** A value written to a `jsonb` column: its text, cast (bound as text, so every driver sends it alike). */
export function json(value: unknown) {
  return sql<unknown>`${JSON.stringify(value)}::jsonb`;
}

/**
 * Migrates and, if needed, loads the seed of today (`today`) (in one transaction, under the schema lock), with the
 * configuration stored, over `config`; whether it loaded it now.
 */
export function bootDemo(
  transactions: TransactionService,
  executor: SqlExecutor,
  today: () => string,
  config: Partial<DemoConfig> | undefined,
): Promise<{ state: DemoState; seeded: boolean }> {
  return transactions.required(async () => {
    await migrate(executor);
    const m = EN_DEMO_META;
    // prettier-ignore
    const meta = await select(sql<string>`to_char(${m.ANCHOR}, 'YYYY-MM-DD')`.as('anchor'), m.SEED_VERSION, m.SEED_MS, m.CONFIG)
      .from(m)
      .where(m.ID.eq(1))
      .fetchOne(executor);
    if (meta && Number(meta['seed_version']) === SEED_VERSION) {
      const stored = typeof meta['config'] === 'string' ? JSON.parse(meta['config']) : meta['config'];
      return {
        state: { anchor: String(meta['anchor']), seedVersion: SEED_VERSION, seedMs: Number(meta['seed_ms']), config: stored as DemoConfig },
        seeded: false,
      };
    }
    // empty database, or a seed of another version: fresh load (the stored configuration applies)
    const stored = meta ? ((typeof meta['config'] === 'string' ? JSON.parse(meta['config']) : meta['config']) as DemoConfig) : undefined;
    return { state: await seedDemo(executor, today(), { ...DEFAULT_CONFIG, ...config, ...stored }), seeded: true };
  });
}

/** Generates the anchor's seed and loads it (in the current transaction); stores the demo state. */
export async function seedDemo(executor: SqlExecutor, anchor: string, config: DemoConfig): Promise<DemoState> {
  const started = performance.now();
  await loadSeed(executor, generate(anchor));
  const seedMs = Math.round(performance.now() - started);
  const m = EN_DEMO_META;
  // prettier-ignore
  await insertInto(m)
    .set(m.ID,           1)
    .set(m.ANCHOR,       anchor)
    .set(m.SEED_VERSION, SEED_VERSION)
    .set(m.SEED_MS,      seedMs)
    .set(m.CONFIG,       json(config))
    .onConflict(m.ID)
    .doUpdate((row, excluded) => row
      .set(m.ANCHOR,       excluded(m.ANCHOR))
      .set(m.SEED_VERSION, excluded(m.SEED_VERSION))
      .set(m.SEED_MS,      excluded(m.SEED_MS))
      .set(m.CONFIG,       excluded(m.CONFIG)))
    .execute(executor);
  return { anchor, seedVersion: SEED_VERSION, seedMs, config };
}
