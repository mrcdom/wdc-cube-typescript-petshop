/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The global interceptors, outside in:
 *
 * 1. `WebResponseInterceptor` — the action methods return the Outcome's (Fetch) `Response`; it is written to
 *    Express only here, after the commit.
 * 2. `SimulationInterceptor` — the demo's simulated latency and failure (`/_demo/config`); off by default on the
 *    server (the initial configuration is zero), the demo routes never suffer them.
 * 3. `TransactionInterceptor` — every request that is not a GET runs in `required` (the wdc-framework-persistence
 *    `TransactionServiceImpl`): an error midway undoes what the request wrote; the response goes out after the commit.
 */
export { WebResponseInterceptor } from './web-response.interceptor';
export { SimulationInterceptor } from './simulation.interceptor';
export { TransactionInterceptor } from './transaction.interceptor';
