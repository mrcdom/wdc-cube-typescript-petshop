/*
 * Compila o núcleo, os dados (memória e SQL) e o backend Nest (lib/) antes dos testes; o tsc -b segue as referências (contrato,
 * núcleo) e é incremental.
 */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export default function setup(): void {
  const tsc = fileURLToPath(new URL('../node_modules/.bin/tsc', import.meta.url));
  for (const project of ['../data-memory', '../data-sql', '../backend-nest']) execFileSync(tsc, ['-b', fileURLToPath(new URL(project, import.meta.url))], { stdio: 'inherit' });
}
