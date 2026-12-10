/*
 * Os projetos da suíte da API, um por backend: a mesma suíte comum (`test/common`) roda sobre a memória (sempre),
 * o SQL no PGlite (sempre) e o SQL num PostgreSQL real quando `PETSHOP_PG_URL` está definida. `test/memory` e
 * `test/sql` são os testes próprios de cada backend. Os projetos `nest-*` rodam a suíte comum contra o aplicativo NestJS
 * (`sources/backend/nest`), em processo, sobre as mesmas bases SQL.
 */
import { fileURLToPath } from 'node:url';
import type { TestProjectInlineConfiguration } from 'vitest/config';

const root = fileURLToPath(new URL('.', import.meta.url));

function project(backend: 'memory' | 'pglite' | 'pg' | 'nest-pglite' | 'nest-pg', label: string, own?: string): TestProjectInlineConfiguration {
  return {
    root,
    test: {
      name: `petshop-backend-test (${label})`,
      // O roteador é puro: Request/Response nativos do Node.
      environment: 'node',
      include: ['test/common/**/*.test.ts', ...(own ? [`test/${own}/**/*.test.ts`] : [])],
      // o núcleo e os dados são lidos compilados (lib/)
      globalSetup: ['./global-setup.ts'],
      env: { PETSHOP_BACKEND: backend },
      // cada arquivo monta o seu backend (semente, banco, aplicativo Nest): com muitos arquivos em paralelo, o tempo de um
      // teste depende da carga dos outros. O limite é folgado em todos os backends; o que mede velocidade são as rotas
      ...(backend === 'memory' ? { testTimeout: 30_000, hookTimeout: 60_000 } : { testTimeout: 60_000, hookTimeout: 120_000 }),
    },
  };
}

export function apiProjects(): TestProjectInlineConfiguration[] {
  return [
    project('memory', 'memória', 'memory'),
    project('pglite', 'PGlite', 'sql'),
    project('nest-pglite', 'Nest + PGlite'),
    ...(process.env['PETSHOP_PG_URL'] ? [project('pg', 'PostgreSQL', 'sql'), project('nest-pg', 'Nest + PostgreSQL')] : []),
  ];
}
