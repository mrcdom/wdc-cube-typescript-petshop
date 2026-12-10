import { defineConfig } from 'vitest/config';
import { apiProjects } from './api-test/vitest.projects.ts';

// Os projetos sem DOM: a apresentação (presentation-test) e a suíte HTTP (api-test), esta uma vez por backend.
export default defineConfig({
  test: {
    projects: ['./presentation-test/vitest.config.ts', ...apiProjects()],
  },
});
