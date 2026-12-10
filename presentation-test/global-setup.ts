/*
 * Compila a apresentação (lib/) antes dos testes: os testes a importam pelo nome do pacote, como o
 * renderer. O tsc -b segue a referência ao contrato (petshop-contract) e o compila antes; é incremental,
 * então sem mudanças é rápido.
 */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export default function setup(): void {
  const tsc = fileURLToPath(new URL('../node_modules/.bin/tsc', import.meta.url));
  const project = fileURLToPath(new URL('../presentation', import.meta.url));
  execFileSync(tsc, ['-b', project], { stdio: 'inherit' });
}
