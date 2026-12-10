import { defineConfig } from 'vitest/config';
import { apiProjects } from './sources/backend/test/vitest.projects.ts';

// Os projetos sem DOM: a base da API por ações (shared/api), a apresentação (frontend/presentation-test) e a suíte HTTP (backend/test), esta uma vez por backend.
export default defineConfig({
  test: {
    projects: ['./sources/shared/api/vitest.config.ts', './sources/frontend/presentation-test/vitest.config.ts', ...apiProjects()],
  },
});
