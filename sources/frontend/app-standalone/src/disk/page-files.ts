/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The page's own data files that the views read with `fetch` (the reports' map): on `file://` the browser does not
 * let `fetch` read the disk, so the disk build carries them inside the script and the page answers them.
 */
import brUf from '../../../views-solid/public/maps/br-uf.json?raw';

/** The files, by path relative to the page. */
const FILES: Record<string, { body: string; type: string }> = {
  'maps/br-uf.json': { body: brUf, type: 'application/json' },
};

/** The answer for a page file (path relative to the page, no query), or `undefined` if it is not one. */
export function pageFile(path: string): Response | undefined {
  const file = FILES[path.replace(/[?#].*$/, '')];
  return file ? new Response(file.body, { headers: { 'Content-Type': file.type } }) : undefined;
}
