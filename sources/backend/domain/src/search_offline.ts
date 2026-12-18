/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * How the search side's failures are told apart: an engine out of reach (`OfflineException` of
 * wdc-persistence-domain, the engine's translation of a refused or reset connection, a timeout, no node alive) and,
 * among those, a timeout — a request that already waited its whole budget.
 */
import { OfflineException } from 'wdc-persistence-domain';

/** The causes of an error, itself first (a few levels: a cycle stops there). */
function* causes(caught: unknown): Generator<unknown> {
  for (let error = caught, depth = 0; error != null && depth < 8; error = (error as { cause?: unknown }).cause, depth++) yield error;
}

/** Whether an error (or one of its causes) is the engine out of reach. */
export function isOffline(caught: unknown): boolean {
  for (const error of causes(caught)) if (error instanceof OfflineException) return true;
  return false;
}

/** Whether an error (or one of its causes) is a request that timed out (the client's `TimeoutError`). */
export function isTimeout(caught: unknown): boolean {
  for (const error of causes(caught)) if ((error as { name?: unknown }).name === 'TimeoutError') return true;
  return false;
}

/**
 * Whether a failure may pass if the request is sent again at once: out of reach, but not after a timeout (the request
 * waited its budget already; another would wait as long).
 */
export function isTransient(caught: unknown): boolean {
  return isOffline(caught) && !isTimeout(caught);
}
