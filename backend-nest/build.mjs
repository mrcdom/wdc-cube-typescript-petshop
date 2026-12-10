/*
 * Empacota o servidor (dist/main.js e dist/seed.js) com o esbuild, com TODAS as dependências dentro: o núcleo e os
 * dados (publicados com importações relativas sem extensão, que o Node não segue), o framework, o Nest, o Express e
 * o pg. A imagem final do Docker é só o Node e a pasta dist/. Ficam de fora apenas os pacotes opcionais que o Nest e o
 * pg procuram em tempo de execução e não usamos (microsserviços, websockets, validação por classes, pg-native).
 */
import { build } from 'esbuild';

const OPTIONAL = [
  '@nestjs/microservices',
  '@nestjs/websockets',
  '@nestjs/platform-socket.io',
  '@fastify/*',
  'class-validator',
  'class-transformer',
  'cache-manager',
  'pg-native',
];

await build({
  entryPoints: { main: 'src/main.ts', seed: 'src/seed.ts' },
  outdir: 'dist',
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  sourcemap: true,
  // o Nest identifica provedores e registra rotas pelo nome das classes
  keepNames: true,
  tsconfig: 'tsconfig.json',
  external: OPTIONAL.flatMap((name) => (name.includes('*') ? [name] : [name, `${name}/*`])),
  // pacotes CommonJS dentro de um módulo ESM pedem `require`
  banner: { js: "import { createRequire as __petshopRequire } from 'node:module'; const require = __petshopRequire(import.meta.url);" },
  logLevel: 'warning',
});
