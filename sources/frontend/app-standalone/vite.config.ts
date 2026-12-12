import solid from '@solidjs/vite-plugin';
import { defineConfig, searchForWorkspaceRoot } from 'vite';
import { browserFiles } from './vite-browser-files.ts';

export default defineConfig(({ mode }) => ({
  // PGlite's files and the ready database next to the page, for the service worker (vite-browser-files.ts)
  plugins: [solid(), browserFiles('served', { emit: true })],
  // PGlite finds its files next to its own module: it is not pre-bundled (the worker passes them anyway)
  optimizeDeps: { exclude: ['@electric-sql/pglite'] },
  // the public files (map, icon) belong to the views, shared by both applications
  publicDir: '../views-solid/public',
  // GitHub Pages serves the project at `/<repo>/`; in development, at the root.
  base: process.env.PUBLIC_BASE_PATH ?? '/',
  // The wdc-cube Logger turns debug/info on when NODE_ENV === 'development'.
  define: { 'process.env.NODE_ENV': JSON.stringify(mode) },
  server: {
    host: '127.0.0.1',
    port: 5181,
    strictPort: true,
    // The development service worker is /src/sw.ts, served as a module; the header lets its
    // scope be the site root, and not /src/.
    headers: { 'Service-Worker-Allowed': '/' },
    // the persistence framework (wdc-persistence-*) comes through a local link, from outside this repository
    fs: { allow: [searchForWorkspaceRoot(process.cwd()), '../../../../wdc-cube-typescript/libs'] },
  },
  build: { outDir: 'build', sourcemap: true },
}));
