/*
 * Empacota o servidor (dist/main.js e dist/seed.js) com o esbuild. O núcleo e os dados são publicados com
 * importações relativas sem extensão (resolução "Bundler"), que o Node não segue: o pacote os inclui. As
 * dependências de terceiros (Nest, pg, rxjs...) ficam de fora e vêm do node_modules da imagem.
 */
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const inline = (name) => name.startsWith('petshop-') || name.startsWith('wdc-framework-');
const external = Object.keys(pkg.dependencies).filter((name) => !inline(name));

await build({
  entryPoints: { main: 'src/main.ts', seed: 'src/seed.ts' },
  outdir: 'dist',
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  sourcemap: true,
  tsconfig: 'tsconfig.json',
  // os pacotes de terceiros e os seus subcaminhos (`@nestjs/core/...`)
  external: external.flatMap((name) => [name, `${name}/*`]),
  banner: { js: "import { createRequire as __petshopRequire } from 'node:module'; const require = __petshopRequire(import.meta.url);" },
  logLevel: 'warning',
});
