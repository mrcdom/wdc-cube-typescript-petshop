/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The search side's lifecycle: the index prepared at the start (created when missing, built when empty or of another
 * version, or again after the seed's load), built again after a demo restore, in the background in the browser (or on
 * the server after a build that failed, retried with a backoff until it answers); at the end of each build the outbox
 * is drained (`OutboxDrainer`) and the side is `ready`. The whole story is told in `backend/persistence_backend.ts`.
 */
import type { IndexBuilt, SearchStatus } from 'petshop-backend-domain';
import { pause } from '../base/offline_guard';
import type { OutboxDrainer } from './outbox_drainer';
import type { SearchSideState } from './search_side_state';

/** The builds of the search side. */
export class SearchBuilder {
  /** The background build running, if any. */
  #building: Promise<SearchStatus> | undefined;
  /** A restore during a background build: build again from the start. */
  #restart = false;
  /** The builds that failed in a row (the backoff of the next one). */
  #buildFailures = 0;

  constructor(
    private readonly side: SearchSideState,
    private readonly drainer: OutboxDrainer,
  ) {}

  /**
   * Prepares the search side at the start (`seeded`: the seed was loaded now, built again): in the background
   * (`searchInBackground`), not waited for; on the server, waited for, and in the background when it fails.
   */
  async start(seeded: boolean): Promise<void> {
    const { search, options, host } = this.side;
    if (options.searchInBackground) {
      this.#buildInBackground(seeded);
      return;
    }
    this.side.status = this.side.unbuilt('building');
    const started = performance.now();
    try {
      const repo = host.system();
      const indexes = await (seeded ? search.rebuild(repo) : search.ready(repo));
      // the rows left by another process, or before a restart
      await this.drainer.drain(repo, host.executor, { all: true });
      this.#searched(indexes, started);
    } catch (caught) {
      this.#buildFailed(caught, started);
      this.#buildInBackground(seeded, this.side.backoff(this.#buildFailures));
    }
  }

  /** After a demo restore: built again (a build running or waiting for its retry builds again from the start). */
  async restored(): Promise<void> {
    if (this.#building) this.#restart = true;
    else if (this.side.options.searchInBackground) this.#buildInBackground(true);
    else await this.#rebuildNow();
  }

  /** Waits for the background build (right away when built); where the side stands then. */
  async built(): Promise<SearchStatus | undefined> {
    while (this.#building) {
      const building = this.#building;
      await building;
      // a restore may have started another one meanwhile
      if (this.#building === building) break;
    }
    return this.side.status;
  }

  /** A restore's build on the server (waited for): in the background when it fails. */
  async #rebuildNow(): Promise<void> {
    const started = performance.now();
    try {
      this.#searched(await this.side.search.rebuild(this.side.host.system()), 0);
    } catch (caught) {
      this.#buildFailed(caught, started);
      this.#buildInBackground(true, this.side.backoff(this.#buildFailures));
    }
  }

  /** The search side is ready, its last build `indexes` (begun at `started`, or 0: not timed). */
  #searched(indexes: readonly IndexBuilt[], started: number): void {
    const search = this.side.search;
    const ms = started > 0 ? Math.round(performance.now() - started) : indexes.reduce((sum, built) => sum + built.ms, 0);
    this.#buildFailures = 0;
    this.side.status = { engine: search.engine, facts: search.facts, state: 'ready', indexes, ms };
    this.side.options.onSearchBuilt?.(this.side.status);
    this.drainer.sweep();
  }

  /** A build failed (begun at `started`): SQL answers, and the next one waits longer. */
  #buildFailed(caught: unknown, started: number): void {
    this.#buildFailures++;
    const delay = this.side.backoff(this.#buildFailures);
    console.error(`[pet shop] the search index was not built; the lists answer over SQL, and it is built again in ${delay} ms.`, caught);
    this.side.status = this.side.unbuilt('failed', Math.round(performance.now() - started));
    this.side.options.onSearchBuilt?.(this.side.status);
  }

  /**
   * Builds the search side in the background (`full`: every index, else those not ready), after `delay` ms (a retry),
   * then drains the outbox (the writes made meanwhile); the repos read it from then on. Started again from the beginning
   * by a restore during it; after a failure, again later (`backoff`).
   */
  #buildInBackground(full: boolean, delay = 0): void {
    const search = this.side.search;
    const { repo, executor } = this.side.host.background();
    if (delay === 0) this.side.status = this.side.unbuilt('building');
    const run = async (): Promise<SearchStatus> => {
      for (let wait = delay; ; wait = this.side.backoff(this.#buildFailures)) {
        if (wait > 0) {
          await pause(wait);
          if (this.side.closed) return this.side.status!;
          this.side.status = this.side.unbuilt('building');
        }
        const started = performance.now();
        try {
          let indexes = await (full ? search.rebuild(repo) : search.ready(repo));
          for (;;) {
            if (this.#restart) {
              this.#restart = false;
              full = true;
              indexes = await search.rebuild(repo);
              continue;
            }
            // the rows written meanwhile (a commit during the drain asks for one more)
            this.drainer.again = false;
            await this.drainer.drain(repo, executor, { all: true });
            if (!this.drainer.again && !this.#restart) break;
          }
          // nothing awaited since the last drain: a commit from now on drains its own rows
          this.#searched(indexes, started);
          return this.side.status!;
        } catch (caught) {
          this.#buildFailed(caught, started);
          // the next attempt: a restore meanwhile builds everything
          full ||= this.#restart;
          this.#restart = false;
        }
      }
    };
    const running: Promise<SearchStatus> = run().finally(() => {
      if (this.#building === running) this.#building = undefined;
    });
    this.#building = running;
  }
}
