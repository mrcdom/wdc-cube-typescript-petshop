/*
 * The API suite projects, one per backend: the same common suite (`test/common`) runs over SQL on PGlite (always, as
 * the browser runs it: one session, `wdc-persistence-pglite`) and on a real PostgreSQL when `PETSHOP_PG_URL` is set.
 * `test/sql` is SQL from the inside; `test/repositories` is the conformance suite of the repositories in the framework
 * pattern, run on each database (not again through Nest); `test/domain` (the seed, the sort key) does not depend on
 * the database and runs once, with PGlite. The `nest-*` projects run the common suite against the NestJS application
 * (`sources/backend/nest`), in process, over the same SQL databases.
 *
 * With a search side (`PETSHOP_SEARCH`, petshop-backend-search) the product list reads an index kept in step with the
 * writes: the common suite runs again, unchanged, on PGlite + Orama (always) and, with `PETSHOP_ES_URL` too, on
 * PostgreSQL + Elasticsearch (through the router and through Nest); `test/search` checks that the index follows each
 * kind of write.
 *
 * What the stores copy (the ready PGlite database, the Orama build, the PostgreSQL template database, the
 * Elasticsearch template indexes) is built once per run by the projects' setup and shared by every file of every
 * project; each store is a copy of its own (test/support/prepared.ts, store.ts, search-sides.ts).
 */
import { fileURLToPath } from 'node:url';
import type { TestProjectInlineConfiguration } from 'vitest/config';

const root = fileURLToPath(new URL('.', import.meta.url));

function project(
  backend: 'pglite' | 'pg' | 'nest-pglite' | 'nest-pg',
  label: string,
  own: readonly string[] = [],
  search: 'none' | 'orama' | 'elastic' = 'none',
): TestProjectInlineConfiguration {
  return {
    root,
    test: {
      name: `petshop-backend-test (${label})`,
      // The router is pure: Node's native Request/Response.
      environment: 'node',
      include: ['test/common/**/*.test.ts', ...own.map((folder) => `test/${folder}/**/*.test.ts`)],
      // the core and the data are read compiled (lib/)
      globalSetup: ['./global-setup.ts'],
      env: { PETSHOP_BACKEND: backend, PETSHOP_SEARCH: search },
      // what a store copies is built once per run (global-setup.ts, test/support/prepared.ts); each test still opens
      // its own copies (database, index, Nest application) and runs beside many others, so its time depends on the
      // load. The slowest tests (an index built in the background, a restore with five Elasticsearch indexes) take
      // 15-20 s on a loaded machine: the limit leaves twice that; what measures speed are the routes
      testTimeout: 40_000,
      hookTimeout: 60_000,
    },
  };
}

export function apiProjects(): TestProjectInlineConfiguration[] {
  return [
    project('pglite', 'PGlite', ['sql', 'repositories', 'domain']),
    project('nest-pglite', 'Nest + PGlite'),
    project('pglite', 'PGlite + Orama', ['search'], 'orama'),
    ...(process.env['PETSHOP_PG_URL'] ? [project('pg', 'PostgreSQL', ['sql', 'repositories']), project('nest-pg', 'Nest + PostgreSQL')] : []),
    ...(process.env['PETSHOP_PG_URL'] && process.env['PETSHOP_ES_URL']
      ? [project('pg', 'PostgreSQL + Elasticsearch', ['search'], 'elastic'), project('nest-pg', 'Nest + PostgreSQL + Elasticsearch', [], 'elastic')]
      : []),
  ];
}
