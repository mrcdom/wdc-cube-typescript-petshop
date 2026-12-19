/*
 * Compiles the presentation (lib/) before the tests: the tests import it by package name, like the
 * renderer does. tsc -b follows the reference to the API (petshop-shared-api) and compiles it first; it is
 * incremental, so with no changes it is fast.
 *
 * Then builds, once per run, the ready database of the in-process API (`buildPgliteImage`, at the fixture's anchor and
 * configuration) and writes its data folder to a file of the run: each test file reads it once and each API opens a
 * copy of it (`customers-pets.fixture.ts`). The file is only read, never opened as a database; removed at the end.
 */
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { TestProject } from 'vitest/node';

export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const tsc = fileURLToPath(new URL('../../../node_modules/.bin/tsc', import.meta.url));
  // the presentation and the SQL data (the in-process API of the customer and pet tests, on PGlite)
  const projects = ['../presentation', '../../backend/persistence'].map((path) => fileURLToPath(new URL(path, import.meta.url)));
  execFileSync(tsc, ['-b', ...projects], { stdio: 'inherit' });
  // after the compilation: they read the packages' lib/
  const [{ PGlite }, { pg_trgm }, { buildPgliteImage, PGLITE_IMAGE_OPTIONS }, { TODAY, CONFIG }] = await Promise.all([
    import('@electric-sql/pglite'),
    import('@electric-sql/pglite/contrib/pg_trgm'),
    import('petshop-backend-persistence'),
    import('./src/anchor'),
  ]);
  const dir = await mkdtemp(join(tmpdir(), 'petshop-presentation-test-'));
  try {
    const db = await PGlite.create({ ...PGLITE_IMAGE_OPTIONS, extensions: { pg_trgm } });
    await buildPgliteImage(db, { today: () => TODAY, config: CONFIG });
    const dump = await db.dumpDataDir('none');
    await db.close();
    const image = join(dir, 'image.pgdata');
    await writeFile(image, new Uint8Array(await dump.arrayBuffer()));
    project.provide('petshopImage', image);
  } catch (caught) {
    await rm(dir, { recursive: true, force: true });
    throw caught;
  }
  return () => rm(dir, { recursive: true, force: true });
}
