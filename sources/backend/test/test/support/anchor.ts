/*
 * What every store is made with: the tests' anchor date and the demo configuration (no latency). The run's preparation
 * (`prepared.ts`, in Vitest's main process) and the stores of each file (`backends.ts`) read the same values, so a copy
 * of what was prepared is the database a file would have seeded itself.
 */

/** The tests' anchor date. */
export const TODAY = '2026-12-04';

/** Demo configuration in the tests: no latency. */
export const CONFIG = { latencyMin: 0, latencyMax: 0 };

/** A test run's backend. */
export type BackendKind = 'pglite' | 'pg' | 'nest-pglite' | 'nest-pg';

/** A test run's search side. */
export type SearchKind = 'none' | 'orama' | 'elastic';
