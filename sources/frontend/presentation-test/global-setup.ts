/*
 * Compiles the presentation (lib/) before the tests: the tests import it by package name, like the
 * renderer does. tsc -b follows the reference to the API (petshop-shared-api) and compiles it first; it is
 * incremental, so with no changes it is fast.
 */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export default function setup(): void {
  const tsc = fileURLToPath(new URL('../../../node_modules/.bin/tsc', import.meta.url));
  // the presentation and the in-memory data (the in-process API of the customer and pet tests)
  const projects = ['../presentation', '../../backend/memory'].map((path) => fileURLToPath(new URL(path, import.meta.url)));
  execFileSync(tsc, ['-b', ...projects], { stdio: 'inherit' });
}
