/*
 * Compila a apresentação (lib/) antes dos testes: os testes a importam pelo nome do pacote, como o
 * renderer. O tsc -b segue a referência à API (petshop-shared-api) e a compila antes; é incremental,
 * então sem mudanças é rápido.
 */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export default function setup(): void {
  const tsc = fileURLToPath(new URL('../../../node_modules/.bin/tsc', import.meta.url));
  // a apresentação e os dados em memória (a API em processo dos testes de tutores e pets)
  const projects = ['../presentation', '../../backend/memory'].map((path) => fileURLToPath(new URL(path, import.meta.url)));
  execFileSync(tsc, ['-b', ...projects], { stdio: 'inherit' });
}
