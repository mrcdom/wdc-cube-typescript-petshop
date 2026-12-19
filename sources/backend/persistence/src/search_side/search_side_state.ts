/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * What the search side's two halves share — its build (`SearchBuilder`) and the outbox's drains (`OutboxDrainer`):
 * where the side stands (`status`), whether the backend stopped (`closed`), the backend's repos and executors for the
 * work in the background (`SearchSideHost`), and the options' defaults (the retries' backoff, the outbox's numbers).
 * The whole story is told in `backend/persistence_backend.ts`.
 */
import type { PetshopRepo, SearchBackend, SearchStatus } from 'petshop-backend-domain';
import type { SqlExecutor } from 'wdc-persistence-sql';
import type { PersistenceBackendOptions } from '../backend/persistence_backend_options';

/**
 * The outbox's defaults (`PersistenceBackendOptions.searchOutbox`). `waitMs`: a drain on a cluster that answers takes
 * a few tens of milliseconds (one bulk with `refresh: 'wait_for'`), well under it; a cluster that hangs holds the
 * request no longer than that, against the 5 s of the requests' timeout.
 */
const OUTBOX = { step: 5_000, leaseMs: 60_000, sweepMs: 5_000, waitMs: 500 } as const;

/** What the search side asks the backend for: the repos and executors of its own work. */
export interface SearchSideHost {
  /** The backend's executor (guarded), on the caller's turn. */
  readonly executor: SqlExecutor;
  /** The repo of the backend's own work (the index's builds): no user, the default language. */
  system(): PetshopRepo;
  /**
   * The repo of the backend's work in the background (a build, a drain of the outbox) and its executor: each statement
   * takes its turn with the requests, and its reads report nothing.
   */
  background(): { repo: PetshopRepo; executor: SqlExecutor };
  /**
   * The repo of a commit's drain and its executor: its statements run on the request's turn until `release` (the
   * request answered before the drain ended), then take their turns with the requests, as `background`'s.
   */
  handOff(): { repo: PetshopRepo; executor: SqlExecutor; release: () => void };
}

/** The search side's shared state. */
export class SearchSideState {
  /** Where the search side stands. */
  status: SearchStatus | undefined;
  /** Stopped (`close`): no retry, sweep or background build any more. */
  closed = false;

  constructor(
    readonly search: SearchBackend,
    readonly options: PersistenceBackendOptions,
    readonly host: SearchSideHost,
  ) {}

  /** The wait before the `attempt`th retry: `firstMs`, doubled each time, up to `maxMs`. */
  backoff(attempt: number): number {
    const first = this.options.searchRetry?.firstMs ?? 1_000;
    const max = this.options.searchRetry?.maxMs ?? 60_000;
    return Math.min(max, first * 2 ** Math.max(0, attempt - 1));
  }

  /** An option of the outbox's drains (`searchOutbox`). */
  outbox(name: keyof typeof OUTBOX): number {
    const own = this.options.searchOutbox?.[name];
    if (own !== undefined) return own;
    // the browser: one page holds the database, no other process leaves rows to sweep
    return name === 'sweepMs' && this.options.searchInBackground ? 0 : OUTBOX[name];
  }

  /** A status of the side with no index built yet (`building`, `failed`), `ms` its time. */
  unbuilt(state: 'building' | 'failed', ms = 0): SearchStatus {
    return { engine: this.search.engine, facts: this.search.facts, state, indexes: [], ms };
  }
}
