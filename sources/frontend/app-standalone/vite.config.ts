import solid from '@solidjs/vite-plugin';
import { defineConfig, searchForWorkspaceRoot } from 'vite';

export default defineConfig(({ mode }) => ({
  plugins: [solid()],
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
