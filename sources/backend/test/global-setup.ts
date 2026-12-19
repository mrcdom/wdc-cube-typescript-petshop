/*
 * Compiles the domain, the seed, the business layer, the data (SQL), the search side and the Nest backend (lib/)
 * before the tests; tsc -b follows the references (API, domain, seed, business, search) and is incremental. Then
 * prepares what the project's stores copy, once per run (`test/support/prepared.ts`): the ready PGlite database, the
 * Orama build, the PostgreSQL template database and the Elasticsearch template indexes.
 */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import type { TestProject } from 'vitest/node';
import type { BackendKind, SearchKind } from './test/support/anchor';

export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const tsc = fileURLToPath(new URL('../../../node_modules/.bin/tsc', import.meta.url));
  for (const path of ['../persistence', '../search', '../nest'])
    execFileSync(tsc, ['-b', fileURLToPath(new URL(path, import.meta.url))], { stdio: 'inherit' });
  // after the compilation: it reads the packages' lib/
  const { prepare } = await import('./test/support/prepared');
  const env = project.config.env;
  const { prepared, teardown } = await prepare({
    backend: (env['PETSHOP_BACKEND'] ?? 'pglite') as BackendKind,
    search: (env['PETSHOP_SEARCH'] || 'none') as SearchKind,
    pgUrl: process.env['PETSHOP_PG_URL'],
    esUrl: process.env['PETSHOP_ES_URL'],
  });
  project.provide('petshopPrepared', prepared);
  return teardown;
}
