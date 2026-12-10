import { defineConfig } from 'vitest/config';

// Os projetos sem DOM: a apresentação (presentation-test) e o roteador da API (api).
export default defineConfig({
  test: {
    projects: ['./presentation-test/vitest.config.ts', './api/vitest.config.ts'],
  },
});
