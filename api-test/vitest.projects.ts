/*
 * Os projetos da suíte da API, um por backend: a mesma suíte comum (`test/common`) roda sobre a memória (sempre),
 * o SQL no PGlite (sempre) e o SQL num PostgreSQL real quando `PETSHOP_PG_URL` está definida. `test/memory` e
 * `test/sql` são os testes próprios de cada backend.
 */
import { fileURLToPath } from 'node:url';
import type { TestProjectInlineConfiguration } from 'vitest/config';

const root = fileURLToPath(new URL('.', import.meta.url));

function project(backend: 'memory' | 'pglite' | 'pg', label: string, own: string): TestProjectInlineConfiguration {
  return {
    root,
    test: {
      name: `petshop-api (${label})`,
      // O roteador é puro: Request/Response nativos do Node.
      environment: 'node',
      include: ['test/common/**/*.test.ts', `test/${own}/**/*.test.ts`],
      // o núcleo e os dados são lidos compilados (lib/)
      globalSetup: ['./global-setup.ts'],
      env: { PETSHOP_BACKEND: backend },
      ...(backend !== 'memory' && { testTimeout: 60_000, hookTimeout: 120_000 }),
    },
  };
}

export function apiProjects(): TestProjectInlineConfiguration[] {
  return [
    project('memory', 'memória', 'memory'),
    project('pglite', 'PGlite', 'sql'),
    ...(process.env['PETSHOP_PG_URL'] ? [project('pg', 'PostgreSQL', 'sql')] : []),
  ];
}
