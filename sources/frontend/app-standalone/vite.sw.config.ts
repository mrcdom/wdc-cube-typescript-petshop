import { defineConfig } from 'vite';

// The build's service worker: a classic file (IIFE), `sw.js` at the root of `base`, next to
// index.html (module workers are not yet supported in every browser).
export default defineConfig(({ mode }) => ({
  define: { 'process.env.NODE_ENV': JSON.stringify(mode) },
  build: {
    outDir: 'build',
    emptyOutDir: false,
    sourcemap: true,
    lib: { entry: 'src/sw.ts', formats: ['iife'], name: 'petshopSw', fileName: () => 'sw.js' },
  },
}));
