/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Where the self-contained builds are: `pnpm build` makes them in `app-standalone`; this project only opens them.
 */
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const STANDALONE = resolve(dirname(fileURLToPath(import.meta.url)), '../../../app-standalone');

/** The served build: the page and its service worker (`sw.js`). */
export const SERVED_ROOT = join(STANDALONE, 'build');
/** The disk build's page, opened from `file://`. */
export const DISK_PAGE = join(STANDALONE, 'build-disk', 'index.html');
/** Its address. */
export const DISK_URL = pathToFileURL(DISK_PAGE).href;

/** The environment variable through which the global setup hands the static server's address to the workers. */
export const SERVED_URL_VAR = 'PETSHOP_E2E_SERVED_URL';

/** Fails early, and says why, when the builds are missing. */
export function assertBuilt(): void {
  const missing = [join(SERVED_ROOT, 'index.html'), join(SERVED_ROOT, 'sw.js'), DISK_PAGE].filter((file) => !existsSync(file));
  if (missing.length) throw new Error(`The self-contained builds are missing (${missing.join(', ')}): run \`pnpm build\` first.`);
}
