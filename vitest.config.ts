import { defineConfig } from 'vitest/config';
import { apiProjects } from './sources/backend/test/vitest.projects.ts';

// The DOM-free projects: the action-based API base (shared/api), the presentation (frontend/presentation-test) and the HTTP suite (backend/test), the latter once per backend.
export default defineConfig({
  test: {
    projects: ['./sources/shared/api/vitest.config.ts', './sources/frontend/presentation-test/vitest.config.ts', ...apiProjects()],
  },
});
