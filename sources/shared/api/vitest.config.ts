import { defineConfig } from 'vitest/config';

// The base of the action API (request building, fields, codecs, Outcome, RestError, RestBinary), read compiled (lib/).
export default defineConfig({
  test: {
    name: 'petshop-shared-api (base)',
    environment: 'node',
    include: ['test/**/*.test.ts'],
    globalSetup: ['./global-setup.ts'],
  },
});
