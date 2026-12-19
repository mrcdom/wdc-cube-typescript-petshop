/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Once per run: checks that the builds exist and serves the served one. The workers inherit the environment the
 * global setup leaves, so the server's address (a free port) reaches them through `PETSHOP_E2E_SERVED_URL`.
 */
import { assertBuilt, SERVED_ROOT, SERVED_URL_VAR } from './builds';
import { serveStatic } from './static-server';

export default async function globalSetup(): Promise<() => Promise<void>> {
  assertBuilt();
  const server = await serveStatic(SERVED_ROOT);
  process.env[SERVED_URL_VAR] = server.url;
  return () => server.close();
}
