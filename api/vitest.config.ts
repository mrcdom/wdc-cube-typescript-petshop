import { defineConfig } from 'vitest/config';

// A base da API por ações (montagem do pedido, Outcome, RestError, RestBinary), lida dos fontes.
export default defineConfig({
  test: {
    name: 'petshop-api (base)',
    environment: 'node',
    include: ['test/**/*.test.ts'],
  },
});
