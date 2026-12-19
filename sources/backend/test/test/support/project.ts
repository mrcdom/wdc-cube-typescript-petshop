/*
 * This file's project (`vitest.projects.ts`): its backend, its search side, and what the run prepared for its stores
 * (`prepared.ts`).
 */
import { inject } from 'vitest';
import type { BackendKind, SearchKind } from './anchor';
import type { Prepared } from './prepared';

/** This run's backend. */
export const BACKEND = (process.env['PETSHOP_BACKEND'] ?? 'pglite') as BackendKind;

/** This run's search side. */
export const SEARCH = (process.env['PETSHOP_SEARCH'] || 'none') as SearchKind;

/** What the run built once for the stores to copy (global-setup.ts). */
export const PREPARED: Prepared = inject('petshopPrepared');

/** A part of the preparation this project needs (an error naming it when the setup did not make it). */
export function prepared<K extends keyof Prepared>(key: K): NonNullable<Prepared[K]> {
  const value = PREPARED[key];
  if (value === undefined) throw new Error(`the run prepared no ${key} for ${BACKEND} + ${SEARCH} (global-setup.ts)`);
  return value!;
}
