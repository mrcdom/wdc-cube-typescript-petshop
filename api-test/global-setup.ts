/*
 * Compila o núcleo e os dados em memória (lib/) antes dos testes; o tsc -b segue as referências (contrato, núcleo)
 * e é incremental.
 */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export default function setup(): void {
  const tsc = fileURLToPath(new URL('../node_modules/.bin/tsc', import.meta.url));
  const project = fileURLToPath(new URL('../data-memory', import.meta.url));
  execFileSync(tsc, ['-b', project], { stdio: 'inherit' });
}
