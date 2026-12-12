/*
 * The API suite projects, one per backend: the same common suite (`test/common`) runs over SQL on PGlite (always, as
 * the browser runs it: one session, `wdc-persistence-pglite`) and on a real PostgreSQL when `PETSHOP_PG_URL` is set.
 * `test/sql` is SQL from the inside; `test/repositories` is the conformance suite of the repositories in the framework
 * pattern, run on each database (not again through Nest); `test/domain` (the seed, the sort key) does not depend on
 * the database and runs once, with PGlite. The `nest-*` projects run the common suite against the NestJS application
 * (`sources/backend/nest`), in process, over the same SQL databases.
 */
import { fileURLToPath } from 'node:url';
import type { TestProjectInlineConfiguration } from 'vitest/config';

const root = fileURLToPath(new URL('.', import.meta.url));

function project(backend: 'pglite' | 'pg' | 'nest-pglite' | 'nest-pg', label: string, own: readonly string[] = []): TestProjectInlineConfiguration {
  return {
    root,
    test: {
      name: `petshop-backend-test (${label})`,
      // The router is pure: Node's native Request/Response.
      environment: 'node',
      include: ['test/common/**/*.test.ts', ...own.map((folder) => `test/${folder}/**/*.test.ts`)],
      // the core and the data are read compiled (lib/)
      globalSetup: ['./global-setup.ts'],
      env: { PETSHOP_BACKEND: backend },
      // each file builds its own backend (seed, database, Nest application): with many files in parallel, one test's
      // time depends on the load of the others. The limit is generous on every backend; what measures speed are the routes
      testTimeout: 60_000,
      hookTimeout: 120_000,
    },
  };
}

export function apiProjects(): TestProjectInlineConfiguration[] {
  return [
    project('pglite', 'PGlite', ['sql', 'repositories', 'domain']),
    project('nest-pglite', 'Nest + PGlite'),
    ...(process.env['PETSHOP_PG_URL'] ? [project('pg', 'PostgreSQL', ['sql', 'repositories']), project('nest-pg', 'Nest + PostgreSQL')] : []),
  ];
}
