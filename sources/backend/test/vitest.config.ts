import { defineConfig } from 'vitest/config';
import { apiProjects } from './vitest.projects.ts';

// A suíte da API sobre cada backend (ver vitest.projects.ts).
export default defineConfig({
  test: {
    projects: apiProjects(),
  },
});
