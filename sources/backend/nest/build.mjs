/*
 * Bundles the server (dist/main.js and dist/seed.js) with esbuild, with ALL dependencies inside: the core and the
 * data (published with extensionless relative imports, which Node does not follow), the framework, Nest, Express and
 * pg. The final Docker image is just Node and the dist/ folder. Only the optional packages that Nest and pg look up
 * at runtime and that we do not use are left out (microservices, websockets, class validation, pg-native).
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
  // Nest identifies providers and registers routes by class name
  keepNames: true,
  tsconfig: 'tsconfig.json',
  external: OPTIONAL.flatMap((name) => (name.includes('*') ? [name] : [name, `${name}/*`])),
  // CommonJS packages inside an ESM module need `require`
  banner: { js: "import { createRequire as __petshopRequire } from 'node:module'; const require = __petshopRequire(import.meta.url);" },
  logLevel: 'warning',
});
