import solid from '@solidjs/vite-plugin';
import { defineConfig, searchForWorkspaceRoot } from 'vite';

export default defineConfig(({ mode }) => ({
  plugins: [solid()],
  // os arquivos públicos (mapa, ícone) são das views, comuns aos dois aplicativos
  publicDir: '../views-solid/public',
  // GitHub Pages serve o projeto em `/<repo>/`; em desenvolvimento, na raiz.
  base: process.env.PUBLIC_BASE_PATH ?? '/',
  // O Logger do wdc-cube liga debug/info com NODE_ENV === 'development'.
  define: { 'process.env.NODE_ENV': JSON.stringify(mode) },
  server: {
    host: '127.0.0.1',
    port: 5181,
    strictPort: true,
    // O service worker de desenvolvimento é /src/sw.ts, servido como módulo; o cabeçalho deixa o
    // escopo dele ser a raiz do site, e não /src/.
    headers: { 'Service-Worker-Allowed': '/' },
    // o framework de persistência (wdc-framework-*) vem por link local, de fora deste repositório
    fs: { allow: [searchForWorkspaceRoot(process.cwd()), '../../../../wdc-cube-typescript/libs'] },
  },
  build: { outDir: 'build', sourcemap: true },
}));
