import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: 'petshop-api',
    // O roteador é puro: Request/Response nativos do Node.
    environment: 'node',
    include: ['test/**/*.test.ts'],
    // os tipos e a lista de usuários vêm da apresentação compilada (lib/)
    globalSetup: ['../presentation-test/global-setup.ts'],
  },
});
