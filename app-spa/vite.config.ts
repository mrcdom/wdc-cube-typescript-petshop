import solid from '@solidjs/vite-plugin';
import { defineConfig } from 'vite';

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
    port: 5182,
    strictPort: true,
    // a API é o backend NestJS (porta 3000): o Vite repassa `/api`, e a página fala com a própria origem
    proxy: { '/api': { target: process.env.PETSHOP_API ?? 'http://127.0.0.1:3000', changeOrigin: true } },
  },
  build: { outDir: 'build', sourcemap: true },
}));
