/*
 * `pnpm docker:prepare` — empacota as bibliotecas do framework (wdc-framework-*) para o build do Docker.
 *
 * Enquanto não estão publicadas no npm, elas entram no repositório por `link:` para fora dele
 * (../wdc-cube-typescript/libs), que o contexto do Docker não enxerga. Este script compila cada uma e a empacota com
 * `pnpm pack` em `vendor/<nome>.tgz` (ignorada pelo git); o Dockerfile troca os `link:` por esses pacotes com um
 * `overrides` só dentro da imagem (scripts/docker-overrides.mjs). Quando as bibliotecas forem publicadas, basta
 * trocar os `link:` dos package.json pela versão e apagar este passo.
 *
 * WDC_LIBS: a pasta das bibliotecas (padrão ../wdc-cube-typescript/libs).
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const libs = resolve(root, process.env.WDC_LIBS ?? '../wdc-cube-typescript/libs');
const vendor = join(root, 'vendor');

// as bibliotecas que algum pacote do repositório (sources/<papel>/<projeto>) pede por `link:`
const linked = new Map();
for (const role of readdirSync(join(root, 'sources'), { withFileTypes: true })) {
  if (!role.isDirectory()) continue;
  for (const dir of readdirSync(join(root, 'sources', role.name), { withFileTypes: true })) {
    if (!dir.isDirectory()) continue;
    let manifest;
    try {
      manifest = JSON.parse(readFileSync(join(root, 'sources', role.name, dir.name, 'package.json'), 'utf8'));
    } catch {
      continue;
    }
    for (const [name, spec] of Object.entries({ ...manifest.dependencies, ...manifest.devDependencies })) {
      if (typeof spec === 'string' && spec.startsWith('link:')) linked.set(name, join(libs, spec.split('/').at(-1)));
    }
  }
}

rmSync(vendor, { recursive: true, force: true });
mkdirSync(vendor);
for (const [name, dir] of linked) {
  // o prepack da biblioteca compila (tsc -b) e copia a LICENSE da raiz de lá; o pnpm troca as dependências
  // `workspace:` entre elas pela versão
  const before = new Set(readdirSync(vendor));
  execFileSync('pnpm', ['pack', '--pack-destination', vendor], { cwd: dir, stdio: ['ignore', 'ignore', 'inherit'] });
  const packed = readdirSync(vendor).find((file) => !before.has(file));
  renameSync(join(vendor, packed), join(vendor, `${name}.tgz`));
  console.log(`vendor/${name}.tgz  ←  ${dir}`);
}
