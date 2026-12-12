/*
 * `pnpm docker:prepare` — packs the framework libraries (wdc-persistence-*) for the Docker build.
 *
 * While they are not published on npm, they enter the repository via `link:` to outside of it
 * (../wdc-cube-typescript/libs), which the Docker context cannot see. This script builds each one and packs it with
 * `pnpm pack` into `vendor/<name>.tgz` (ignored by git); the Dockerfile swaps the `link:` entries for these packages
 * with an `overrides` only inside the image (scripts/docker-overrides.mjs). Once the libraries are published, just
 * replace the `link:` entries in the package.json files with the version and drop this step.
 *
 * WDC_LIBS: the libraries folder (default ../wdc-cube-typescript/libs).
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const libs = resolve(root, process.env.WDC_LIBS ?? '../wdc-cube-typescript/libs');
const vendor = join(root, 'vendor');

// the libraries that some package of the repository (sources/<role>/<project>) requests via `link:`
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
  // the library's prepack builds it (tsc -b) and copies the LICENSE from its root; pnpm replaces the `workspace:`
  // dependencies between them with the version
  const before = new Set(readdirSync(vendor));
  execFileSync('pnpm', ['pack', '--pack-destination', vendor], { cwd: dir, stdio: ['ignore', 'ignore', 'inherit'] });
  const packed = readdirSync(vendor).find((file) => !before.has(file));
  renameSync(join(vendor, packed), join(vendor, `${name}.tgz`));
  console.log(`vendor/${name}.tgz  ←  ${dir}`);
}
