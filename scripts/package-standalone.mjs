/*
 * `pnpm package:standalone [--zip]` — the self-contained version that opens straight from the disk: unzip, double-click
 * `index.html` (`file://`), no server and no internet.
 *
 * Builds the packages app-standalone depends on and its disk build (`vite.disk.config.ts`: one classic script with
 * the images inlined, the API running in the page itself over PGlite, with PGlite's files and the ready database
 * inside the script; the data in the browser's IndexedDB — or in memory where the browser blocks it for local files),
 * then copies it to `dist/petshop-standalone/` with a README.txt. With `--zip`,
 * also writes `dist/petshop-standalone.zip` (the folder `petshop-standalone/` inside it).
 *
 *   --zip   also writes the zip
 *
 * The addresses are relative to the folder, so it also works from any static server, at any path. The served build
 * with the API in a service worker (`pnpm dev`, app-standalone's `build/`, `PUBLIC_BASE_PATH`) is not packaged here.
 */
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync } from 'fflate';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const build = join(root, 'sources', 'frontend', 'app-standalone', 'build-disk');
const dist = join(root, 'dist');
const name = 'petshop-standalone';
const folder = join(dist, name);
const zipFile = join(dist, `${name}.zip`);

// :: Arguments

const args = process.argv.slice(2);
let zip = false;
for (const arg of args) {
  if (arg === '--zip') zip = true;
  else if (arg === '--help' || arg === '-h') {
    console.log('pnpm package:standalone [--zip]');
    process.exit(0);
  } else {
    console.error(`package:standalone: unknown argument "${arg}" (use --zip)`);
    process.exit(1);
  }
}

// :: Build (what app-standalone depends on, in dependency order; then its disk build)

const run = (...pnpmArgs) =>
  execFileSync('pnpm', pnpmArgs, { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' });

console.log('Building the self-contained version (opens from the disk)...');
run('--filter', 'petshop-frontend-app-standalone^...', 'run', 'build');
run('--filter', 'petshop-frontend-app-standalone', 'run', 'build:disk');
if (!existsSync(join(build, 'index.html')) || !existsSync(join(build, 'petshop.js'))) {
  console.error(`package:standalone: the build did not produce index.html and petshop.js in ${relative(root, build)}`);
  process.exit(1);
}

// :: The folder

rmSync(folder, { recursive: true, force: true });
rmSync(zipFile, { force: true });
mkdirSync(dist, { recursive: true });
cpSync(build, folder, { recursive: true });
writeFileSync(
  join(folder, 'README.txt'),
  `Patas & Cia — wdc-cube demonstration pet shop

How to open it
  1. Unzip the file.
  2. Open index.html in this folder with a double click (Chrome, Edge, Firefox or Safari).
     No server and no internet needed.

Users (password for everyone: petshop)
  ana    manager (sees everything)
  bruno  front desk
  carla  veterinarian
  davi   bath and grooming
  elisa  cashier

The data is a PostgreSQL database (PGlite) kept in the browser itself (IndexedDB), copied at the first opening from
the ready database inside petshop.js. Where the browser does not keep data for files opened from the disk, it stays in
memory and starts over each time the page is opened. Only one tab at a time can use the data: a second tab offers to
take it over. To go back to the original data: Settings > Demo API > Restore the data.
`.replace(/\n/g, process.platform === 'win32' ? '\r\n' : '\n'),
);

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

const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;
const files = filesOf(folder);
const size = files.reduce((total, file) => total + statSync(file).size, 0);
console.log(`\n${relative(root, folder)}${sep}: ${files.length} files, ${mb(size)}`);

// :: The zip (optional)

if (zip) {
  const entries = {};
  for (const file of files) {
    entries[`${name}/${relative(folder, file).split(sep).join('/')}`] = [readFileSync(file), { mtime: statSync(file).mtime }];
  }
  writeFileSync(zipFile, zipSync(entries, { level: 9 }));
  console.log(`${relative(root, zipFile)}: ${mb(statSync(zipFile).size)}`);
}

console.log(`\nOpen ${relative(root, join(folder, 'index.html'))} with a double click (file://), no server needed.`);
