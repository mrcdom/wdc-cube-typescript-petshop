/*
 * Compiles the domain, the seed, the business layer, the data (SQL), the search side and the Nest backend (lib/)
 * before the tests; tsc -b follows the references (API, domain, seed, business, search) and is incremental.
 */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export default function setup(): void {
  const tsc = fileURLToPath(new URL('../../../node_modules/.bin/tsc', import.meta.url));
  for (const project of ['../persistence', '../search', '../nest'])
    execFileSync(tsc, ['-b', fileURLToPath(new URL(project, import.meta.url))], { stdio: 'inherit' });
}
