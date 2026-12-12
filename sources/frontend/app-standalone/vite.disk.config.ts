import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import solid from '@solidjs/vite-plugin';
import { defineConfig, type Plugin } from 'vite';
import { browserFiles } from './vite-browser-files.ts';

/**
 * The disk build: a folder that opens straight from the disk (`index.html` by double click, `file://`), with no server.
 * The served build (vite.config.ts + vite.sw.config.ts) stays as it is; this one is an additional target.
 *
 * - `base: './'`: every address relative to the folder;
 * - a single classic script (IIFE, the dynamic imports inlined): browsers refuse ES module scripts from `file://`;
 * - images and fonts inlined (data URLs), no `crossorigin`, no module preload;
 * - no service worker (there is none on `file://`): the entry is `src/disk/main.tsx`, which runs the API in the page;
 * - PGlite's files and the ready database inside the script, gzip-compressed in base64 (vite-browser-files.ts).
 */
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [solid(), diskEntry(), classicScript(), browserFiles('disk')],
  // no public folder: the icon is emitted next to the page, and the map the reports draw goes inside the script
  // (`fetch` does not read files from `file://`: the page answers it, see src/disk/page-files.ts)
  publicDir: false,
  define: {
    'process.env.NODE_ENV': JSON.stringify(mode),
    // a classic script has no `import.meta`: the base of a `new URL(resource, import.meta.url)` is the page
    'import.meta.url': 'document.baseURI',
  },
  build: {
    outDir: 'build-disk',
    emptyOutDir: true,
    sourcemap: false,
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    cssCodeSplit: false,
    modulePreload: false,
    chunkSizeWarningLimit: 100_000,
    rolldownOptions: {
      // the dynamic-import helper Vite adds reads `import.meta.resolve`, absent (and unused) in a single classic script
      checks: { emptyImportMeta: false },
      output: {
        format: 'iife',
        codeSplitting: false,
        entryFileNames: 'petshop.js',
        assetFileNames: 'petshop[extname]',
      },
    },
  },
}));

/** The page's entry becomes the disk one (`src/disk/main.tsx`), and the views' icon goes next to the page. */
function diskEntry(): Plugin {
  return {
    name: 'petshop-disk-entry',
    enforce: 'pre',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => html.replace('/src/main.tsx', '/src/disk/main.tsx'),
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'favicon.svg', source: readFileSync(resolve(import.meta.dirname, '../views-solid/public/favicon.svg')) });
    },
  };
}

/**
 * Vite writes `<script type="module" crossorigin>` and `<link crossorigin>`: on `file://` a module or `crossorigin`
 * makes the browser refuse the file. It becomes a classic script with `defer` (it runs after the document is parsed,
 * as the module did).
 */
function classicScript(): Plugin {
  return {
    name: 'petshop-classic-script',
    enforce: 'post',
    transformIndexHtml(html) {
      return html
        .replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/g, '<script defer src="$1"></script>')
        .replace(/<script type="module" src="([^"]+)"><\/script>/g, '<script defer src="$1"></script>')
        .replace(/ crossorigin(?=[ >])/g, '');
    },
  };
}
