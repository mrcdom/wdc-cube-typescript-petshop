/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * A static file server for the served build (`app-standalone/build/`), as a static site would host it: files only, no
 * fallback, no compression. The API runs in the page's service worker, so this is all the "server" there is. Under a
 * base path (`/<repo>/`, as GitHub Pages serves a project), what lies outside it is not found.
 */
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize, sep } from 'node:path';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.map': 'application/json',
  '.svg': 'image/svg+xml',
  // the browser compiles PGlite's WebAssembly while it streams only under its own type
  '.wasm': 'application/wasm',
};

/** A running server: its address (with the trailing slash) and how to stop it. */
export interface StaticServer {
  url: string;
  close(): Promise<void>;
}

/** Serves `root` on 127.0.0.1 (a secure context, where service workers register) at a free port, under `base`. */
export async function serveStatic(root: string, base = '/'): Promise<StaticServer> {
  const server: Server = createServer((request, response) => {
    void (async () => {
      const full = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
      const path = full.startsWith(base) ? `/${full.slice(base.length)}` : undefined;
      const file = path === undefined ? '' : normalize(join(root, path.endsWith('/') ? `${path}index.html` : path));
      const info = file.startsWith(root + sep) ? await stat(file).catch(() => undefined) : undefined;
      if (!info?.isFile()) {
        response.writeHead(404).end();
        return;
      }
      response.writeHead(200, {
        'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
        'content-length': info.size,
        'cache-control': 'no-cache',
      });
      createReadStream(file).pipe(response);
    })();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}${base}`,
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}
