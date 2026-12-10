/*
 * Compila o domínio, os recursos, os dados (memória e SQL) e o backend Nest (lib/) antes dos testes; o tsc -b segue as referências (API, domínio, recursos)
 * e é incremental.
 */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export default function setup(): void {
  const tsc = fileURLToPath(new URL('../../../node_modules/.bin/tsc', import.meta.url));
  for (const project of ['../memory', '../sql', '../nest']) execFileSync(tsc, ['-b', fileURLToPath(new URL(project, import.meta.url))], { stdio: 'inherit' });
}
