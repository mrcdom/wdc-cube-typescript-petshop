/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * What the in-process API's database is made with (`global-setup.ts` builds it once per run, at these values).
 */

/** Anchor date of the test database. */
export const TODAY = '2026-12-04';

/** The demo configuration: no latency, no failures. */
export const CONFIG = { latencyMin: 0, latencyMax: 0, failRate: 0 };

declare module 'vitest' {
  interface ProvidedContext {
    /** The file of the ready database's data folder (`dumpDataDir`), built once per run. */
    petshopImage: string;
  }
}
