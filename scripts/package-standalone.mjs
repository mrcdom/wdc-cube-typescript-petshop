/*
 * `pnpm package:standalone [--zip] [--base /path/]` — the self-contained version (app-standalone: the screens and the
 * API in a service worker), ready to be served by any static server.
 *
 * Builds app-standalone and the packages it depends on, then copies its build (without the source maps) to
 * `dist/petshop-standalone/`. With `--zip`, also writes `dist/petshop-standalone.zip` (the folder's content at the
 * zip's root).
 *
 *   --zip           also writes the zip
 *   --base /path/   the address the version is served from (default `/`, the site root); the same as
 *                   PUBLIC_BASE_PATH
 *
 * Opening `index.html` from the disk (`file://`) does not work: the browser registers a service worker only over
 * http(s) or on localhost. Serve the folder, e.g. `python3 -m http.server 8080` inside it.
 */
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync } from 'fflate';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const build = join(root, 'sources', 'frontend', 'app-standalone', 'build');
const dist = join(root, 'dist');
const folder = join(dist, 'petshop-standalone');
const zipFile = join(dist, 'petshop-standalone.zip');

// :: Arguments

const args = process.argv.slice(2);
let zip = false;
let base = process.env.PUBLIC_BASE_PATH;
for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg === '--zip') zip = true;
  else if (arg === '--base') base = args[++i];
  else if (arg.startsWith('--base=')) base = arg.slice('--base='.length);
  else if (arg === '--help' || arg === '-h') {
    console.log('pnpm package:standalone [--zip] [--base /path/]');
    process.exit(0);
  } else {
    console.error(`package:standalone: unknown argument "${arg}" (use --zip, --base /path/)`);
    process.exit(1);
  }
}
if (base !== undefined) {
  if (!base) {
    console.error('package:standalone: --base needs a path, e.g. --base /petshop/');
    process.exit(1);
  }
  // vite wants the base with the slashes at both ends
  base = `/${base.replace(/^\/+|\/+$/g, '')}/`.replace('//', '/');
}

// :: Build (app-standalone and what it depends on, in dependency order)

const env = { ...process.env, ...(base !== undefined && { PUBLIC_BASE_PATH: base }) };
console.log(`Building the self-contained version (base ${base ?? '/'})...`);
execFileSync('pnpm', ['--filter', 'petshop-frontend-app-standalone...', 'run', 'build'], {
  cwd: root,
  env,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
if (!existsSync(join(build, 'index.html')) || !existsSync(join(build, 'sw.js'))) {
  console.error(`package:standalone: the build did not produce index.html and sw.js in ${relative(root, build)}`);
  process.exit(1);
}

// :: The folder (without the source maps)

rmSync(folder, { recursive: true, force: true });
rmSync(zipFile, { force: true });
mkdirSync(dist, { recursive: true });
cpSync(build, folder, { recursive: true, filter: (source) => !source.endsWith('.map') });

/** The folder's files, relative to it, with `/` as separator (the zip's paths). */
function filesOf(dir) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...filesOf(path));
    else files.push(path);
  }
  return files;
}

const files = filesOf(folder);
const size = files.reduce((total, file) => total + statSync(file).size, 0);
console.log(`\n${relative(root, folder)}${sep}: ${files.length} files, ${(size / 1024 / 1024).toFixed(1)} MB`);

// :: The zip (optional)

if (zip) {
  const entries = {};
  for (const file of files) entries[relative(folder, file).split(sep).join('/')] = [readFileSync(file), { mtime: statSync(file).mtime }];
  writeFileSync(zipFile, zipSync(entries, { level: 9 }));
  console.log(`${relative(root, zipFile)}: ${(statSync(zipFile).size / 1024 / 1024).toFixed(1)} MB`);
}

console.log(`\nServe it with any static server, e.g.: cd ${relative(root, folder)} && python3 -m http.server 8080`);
