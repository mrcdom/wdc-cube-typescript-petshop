import solid from '@solidjs/vite-plugin';
import { defineConfig } from 'vite';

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
    port: 5182,
    strictPort: true,
    // the API is the NestJS backend (port 3000): Vite forwards `/api`, and the page talks to its own origin
    proxy: { '/api': { target: process.env.PETSHOP_API ?? 'http://127.0.0.1:3000', changeOrigin: true } },
  },
  build: { outDir: 'build', sourcemap: true },
}));
