import { defineConfig } from 'vitest/config';
import { apiProjects } from './vitest.projects.ts';

// The API suite over each backend (see vitest.projects.ts).
export default defineConfig({
  test: {
    projects: apiProjects(),
  },
});
