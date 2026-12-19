/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The ready database: a PGlite migrated and seeded ahead of time, whose data folder (`dumpDataDir`) is shipped with the
 * self-contained build and copied at the first opening in the browser (`loadDataDir`), so the browser never generates
 * nor loads the seed. The tests copy it too (one per test).
 *
 * How it is made small (the folder goes over the network, or inside the disk build's script):
 *
 * - **WAL segments of 1 MB** (`initdb --wal-segsize=1`, instead of 16 MB), no recycled segments (`wal_recycle = off`)
 *   and few kept (`min_wal_size`): after the final `CHECKPOINT` the folder has a single, mostly empty, segment. In the
 *   browser it also matters at each commit: PGlite writes the changed files whole to IndexedDB, and the current WAL
 *   segment is one of them. The settings go with the folder (`postgresql.conf`).
 * - **No template databases** (`template0`, `template1`): nothing creates a database in the browser.
 * - **`VACUUM FULL`** after the load: the tables and indexes without the dead rows the load leaves behind (the stock
 *   totals are filled by an `UPDATE`).
 */
import type { DemoConfig } from 'petshop-backend-domain';
import type { PgliteSession } from 'wdc-persistence-pglite';
import { PersistenceBackend } from '../backend/persistence_backend';
import { pgliteDatabase } from './pglite_database';

/**
 * The options to create the PGlite the image is made in (`PGlite.create({ ...PGLITE_IMAGE_OPTIONS, extensions })`). The
 * schema needs the `pg_trgm` extension (the trigram indexes of migration 5): every PGlite that opens the database —
 * the image's, a copy of it — loads it (`extensions: { pg_trgm }`, `@electric-sql/pglite/contrib/pg_trgm`; in the
 * browser, from the address the build gives).
 */
export const PGLITE_IMAGE_OPTIONS = {
  initDbStartParams: ['--wal-segsize=1'],
  postgresqlconf: ['wal_recycle = off', 'min_wal_size = 2MB', 'max_wal_size = 32MB'],
};

/** What the image was made with. */
export interface PgliteImageInfo {
  /** The seed's anchor date (`YYYY-MM-DD`). */
  readonly anchor: string;
  readonly seedVersion: number;
  /** How long the migrations and the seed load took (ms). */
  readonly seedMs: number;
}

/**
 * Makes the image in an empty PGlite created with {@link PGLITE_IMAGE_OPTIONS}: migrates, loads the seed (anchored at
 * `today`, with the initial demo configuration) and compacts it. The caller then takes `dumpDataDir()`.
 */
export async function buildPgliteImage(session: PgliteSession, options: { today: () => string; config?: Partial<DemoConfig> }): Promise<PgliteImageInfo> {
  const backend = new PersistenceBackend({ database: pgliteDatabase(session), ...options });
  const { anchor, seedVersion, seedMs } = await backend.demo.state();
  for (const name of ['template0', 'template1']) {
    await session.query(`ALTER DATABASE ${name} IS_TEMPLATE false`);
    await session.query(`DROP DATABASE ${name}`);
  }
  await session.query('VACUUM FULL');
  await session.query('CHECKPOINT');
  return { anchor, seedVersion, seedMs };
}
