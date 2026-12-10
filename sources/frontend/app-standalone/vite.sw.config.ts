import { defineConfig } from 'vite';

// O service worker do build: um arquivo clássico (IIFE), `sw.js` na raiz do `base`, ao lado do
// index.html (o worker em módulo ainda não vale em todos os navegadores).
export default defineConfig(({ mode }) => ({
  define: { 'process.env.NODE_ENV': JSON.stringify(mode) },
  build: {
    outDir: 'build',
    emptyOutDir: false,
    sourcemap: true,
    lib: { entry: 'src/sw.ts', formats: ['iife'], name: 'petshopSw', fileName: () => 'sw.js' },
  },
}));
