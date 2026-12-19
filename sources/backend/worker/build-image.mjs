/*
 * The ready database the self-contained build ships (`lib/image/petshop.tar.gz` and `lib/image/petshop.json`): a
 * PGlite migrated and seeded here, at build time, with today's anchor (`buildPgliteImage`,
 * petshop-backend-persistence), its data folder taken with `dumpDataDir('gzip')`. The browser copies it at the first
 * opening instead of generating and loading the seed (see src/browser-database.ts).
 *
 * The SQL data is published with extensionless relative imports, which Node does not follow: esbuild bundles the entry
 * first (PGlite stays outside, loaded from node_modules). The image is made again only when what it depends on
 * changed (the compiled domain, seed and SQL data, PGlite's version) or the day changed (the anchor is today).
 *
 *   --force   makes it again anyway
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = join(here, 'lib', 'image');
const imageFile = join(out, 'petshop.tar.gz');
const infoFile = join(out, 'petshop.json');
const force = process.argv.includes('--force');

const localToday = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};

/** The files under a folder, sorted (the key's input). */
function filesOf(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) => (entry.isDirectory() ? filesOf(join(dir, entry.name)) : entry.name.endsWith('.js') ? [join(dir, entry.name)] : []))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)); // by code unit, as the default sort: the key must not depend on the locale
}

const require = createRequire(import.meta.url);
const pgliteVersion = JSON.parse(readFileSync(join(require.resolve('@electric-sql/pglite').replace(/dist[\\/].*$/, ''), 'package.json'), 'utf8')).version;
const today = localToday();
const hash = createHash('sha256').update(`${today}\n${pgliteVersion}\n`);
for (const project of ['domain', 'seed', 'business', 'persistence']) {
  for (const file of filesOf(resolve(here, '..', project, 'lib'))) hash.update(file.slice(here.length)).update(readFileSync(file));
}
const key = hash.digest('hex');

if (!force && existsSync(imageFile) && existsSync(infoFile) && JSON.parse(readFileSync(infoFile, 'utf8')).key === key) {
  console.log('petshop image: up to date');
  process.exit(0);
}

mkdirSync(out, { recursive: true });
const entry = join(out, '.make-image.mjs');
await build({
  stdin: {
    contents: `export { buildPgliteImage, PGLITE_IMAGE_OPTIONS } from 'petshop-backend-persistence';`,
    resolveDir: here,
    loader: 'js',
  },
  outfile: entry,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  external: ['@electric-sql/pglite'],
  logLevel: 'warning',
});

const started = performance.now();
const { PGlite } = await import('@electric-sql/pglite');
const { pg_trgm } = await import('@electric-sql/pglite/contrib/pg_trgm');
const { buildPgliteImage, PGLITE_IMAGE_OPTIONS } = await import(pathToFileURL(entry).href);
const db = await PGlite.create({ ...PGLITE_IMAGE_OPTIONS, extensions: { pg_trgm } });
const made = await buildPgliteImage(db, { today: () => today });
const dump = await db.dumpDataDir('gzip');
const raw = await db.dumpDataDir('none');
await db.close();
writeFileSync(imageFile, Buffer.from(await dump.arrayBuffer()));
rmSync(entry, { force: true });
const info = { key, ...made, pglite: pgliteVersion, bytes: statSync(imageFile).size, rawBytes: raw.size };
writeFileSync(infoFile, `${JSON.stringify(info, null, 2)}\n`);
const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;
console.log(
  `petshop image: anchor ${made.anchor}, seed v${made.seedVersion}, ${mb(info.bytes)} (${mb(info.rawBytes)} uncompressed), made in ${Math.round(performance.now() - started)} ms`,
);
