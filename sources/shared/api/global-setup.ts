/*
 * Compiles the API (lib/) before the tests: the tests read it compiled, as its consumers do. The actions' fields use
 * standard decorators, which tsc lowers and the tests' transform (Vite) does not. Incremental: fast with no changes.
 */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export default function setup(): void {
  const tsc = fileURLToPath(new URL('../../../node_modules/.bin/tsc', import.meta.url));
  execFileSync(tsc, ['-b', fileURLToPath(new URL('.', import.meta.url))], { stdio: 'inherit' });
}
