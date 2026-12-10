import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: 'petshop-api',
    // O roteador é puro: Request/Response nativos do Node.
    environment: 'node',
    include: ['test/**/*.test.ts'],
    // o núcleo e os dados em memória são lidos compilados (lib/)
    globalSetup: ['./global-setup.ts'],
  },
});
