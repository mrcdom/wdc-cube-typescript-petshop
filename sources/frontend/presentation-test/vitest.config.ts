import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: 'petshop-frontend-presentation-test',
    // No DOM: the presentation does not touch a document. Needing one here would be a view leak.
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // The presentation is consumed compiled (lib/), as in the renderer: it compiles first (incremental).
    globalSetup: ['./global-setup.ts'],
    // the customer and pet tests bring up the in-process API (a copy of the database the setup builds once per run) and
    // run together with the API suite: about 1 s each on a loaded machine; the default 5 s would measure the load, not
    // the presentation
    testTimeout: 15_000,
  },
});
