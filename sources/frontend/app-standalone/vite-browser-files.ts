/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The files the API in the browser needs besides the code: PGlite's (its WebAssembly modules, its file system bundle
 * and the `pg_trgm` extension's bundle) and the ready database the worker package builds (`petshop-backend-worker`, `lib/image/petshop.tar.gz`).
 *
 * - **Served** (`browserFiles('served')`, the page's and the service worker's builds, and `pnpm dev`): the files go
 *   next to the page, under `assets/`, with the content's hash in the name; `virtual:petshop-browser-files` tells the
 *   service worker their addresses (relative to its scope). In development the server answers them.
 * - **Disk** (`browserFiles('disk')`): `fetch` does not read files from `file://`, so they go inside the script:
 *   `virtual:petshop-browser-files` exports each one gzip-compressed in base64 (the image is already gzip).
 *
 * PGlite looks for its files next to its own module (`new URL('./pglite.wasm', import.meta.url)`), which makes Vite
 * copy them into the build — inline, in the service worker's and the disk build's single script. The API always hands
 * them over itself (`PGlite.create({ pgliteWasmModule, initdbWasmModule, fsBundle })`), so those addresses are
 * rewritten to the page's (or the worker's) own, which nothing fetches.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import type { Plugin } from 'vite';

const VIRTUAL = 'virtual:petshop-browser-files';
/** PGlite's own address of one of its files. */
const PGLITE_FILE_URL = /new URL\((["'])(?:\.\/)?(pglite\.wasm|pglite\.data|initdb\.wasm)\1\s*,\s*import\.meta\.url\)/g;
const RESOLVED = `\0${VIRTUAL}`;

const workerDir = resolve(import.meta.dirname, '../../backend/worker');
const pgliteDist = dirname(createRequire(join(workerDir, 'package.json')).resolve('@electric-sql/pglite'));

/** A file: where it comes from, its name in the build, and whether it is already compressed. */
interface BrowserFile {
  readonly key: 'image' | 'pgliteWasm' | 'initdbWasm' | 'fsBundle' | 'trigram';
  readonly source: string;
  readonly type: string;
  readonly gzipped: boolean;
}

const FILES: readonly BrowserFile[] = [
  { key: 'image', source: join(workerDir, 'lib', 'image', 'petshop.tar.gz'), type: 'application/octet-stream', gzipped: true },
  { key: 'pgliteWasm', source: join(pgliteDist, 'pglite.wasm'), type: 'application/wasm', gzipped: false },
  { key: 'initdbWasm', source: join(pgliteDist, 'initdb.wasm'), type: 'application/wasm', gzipped: false },
  { key: 'fsBundle', source: join(pgliteDist, 'pglite.data'), type: 'application/octet-stream', gzipped: false },
  { key: 'trigram', source: join(pgliteDist, 'pg_trgm.tar.gz'), type: 'application/octet-stream', gzipped: true },
];

function read(file: BrowserFile): Buffer {
  if (!existsSync(file.source)) {
    throw new Error(`${file.source} is missing: build the worker first (pnpm --filter petshop-backend-worker build)`);
  }
  return readFileSync(file.source);
}

/** The file's name in the build: `assets/<name>-<hash><extension>`. */
function builtName(file: BrowserFile, content: Buffer): string {
  const name = basename(file.source);
  const dot = name.indexOf('.');
  const hash = createHash('sha256').update(content).digest('hex').slice(0, 10);
  return `assets/${name.slice(0, dot)}-${hash}${name.slice(dot)}`;
}

/** The plugin (see the file's comment). */
export function browserFiles(mode: 'served' | 'disk', options: { emit?: boolean } = {}): Plugin {
  /** Served: the name of each file in the build, and its content (read again at each build, the image may change). */
  const served = () => new Map(FILES.map((file) => [file, builtName(file, read(file))] as const));
  let base = '/';

  return {
    name: 'petshop-browser-files',
    enforce: 'pre',
    configResolved(config) {
      base = config.base;
    },
    resolveId: (id) => (id === VIRTUAL ? RESOLVED : undefined),
    transform(code, id) {
      if (!/[\\/]@electric-sql[\\/]pglite[\\/]dist[\\/]/.test(id) || !PGLITE_FILE_URL.test(code)) return undefined;
      PGLITE_FILE_URL.lastIndex = 0;
      return { code: code.replace(PGLITE_FILE_URL, 'new URL($1$2$1, globalThis.location.href)'), map: null };
    },
    load(id) {
      if (id !== RESOLVED) return undefined;
      if (mode === 'served') {
        const names = Object.fromEntries([...served()].map(([file, name]) => [file.key, name]));
        return `export const BROWSER_FILES = ${JSON.stringify(names)};`;
      }
      const lines = FILES.map((file) => {
        const content = read(file);
        this.addWatchFile(file.source);
        return `  ${file.key}: ${JSON.stringify((file.gzipped ? content : gzipSync(content, { level: 9 })).toString('base64'))},`;
      });
      return `/** Each file gzip-compressed, in base64. */\nexport const BROWSER_FILES = {\n${lines.join('\n')}\n};`;
    },
    configureServer(server) {
      if (mode !== 'served') return;
      server.middlewares.use((request, response, next) => {
        const path = (request.url ?? '').replace(/[?#].*$/, '');
        for (const [file, name] of served()) {
          if (path !== `${base}${name}`) continue;
          response.setHeader('Content-Type', file.type);
          response.setHeader('Cache-Control', 'no-cache');
          response.end(read(file));
          return;
        }
        next();
      });
    },
    generateBundle() {
      if (mode !== 'served' || !options.emit) return;
      for (const [file, name] of served()) this.emitFile({ type: 'asset', fileName: name, source: read(file) });
    },
  };
}
