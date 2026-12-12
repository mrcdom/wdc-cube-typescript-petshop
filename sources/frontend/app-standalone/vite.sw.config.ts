import { defineConfig } from 'vite';
import { browserFiles } from './vite-browser-files.ts';

// The build's service worker: a classic file (IIFE), `sw.js` at the root of `base`, next to
// index.html (module workers are not yet supported in every browser). PGlite's files and the ready database are
// emitted by the page's build (vite.config.ts); here, only their addresses (vite-browser-files.ts).
export default defineConfig(({ mode }) => ({
  plugins: [browserFiles('served')],
  define: { 'process.env.NODE_ENV': JSON.stringify(mode) },
  build: {
    outDir: 'build',
    emptyOutDir: false,
    sourcemap: true,
    lib: { entry: 'src/sw.ts', formats: ['iife'], name: 'petshopSw', fileName: () => 'sw.js' },
  },
}));
