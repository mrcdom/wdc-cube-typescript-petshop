import { defineConfig } from 'vitest/config';

// Os projetos sem DOM: a apresentação (presentation-test) e a suíte HTTP (api-test).
export default defineConfig({
  test: {
    projects: ['./presentation-test/vitest.config.ts', './api-test/vitest.config.ts'],
  },
});
