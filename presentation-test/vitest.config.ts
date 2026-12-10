import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: 'petshop',
    // Sem DOM: a apresentação não toca em documento. Precisar de um aqui seria vazamento da view.
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // A apresentação é consumida compilada (lib/), como no renderer: compila antes (incremental).
    globalSetup: ['./global-setup.ts'],
  },
});
