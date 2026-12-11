import { defineConfig } from 'vitest/config';

// The base of the action API (request building, Outcome, RestError, RestBinary), read from the sources.
export default defineConfig({
  test: {
    name: 'petshop-shared-api (base)',
    environment: 'node',
    include: ['test/**/*.test.ts'],
  },
});
