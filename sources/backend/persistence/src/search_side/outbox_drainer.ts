/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The outbox's drains: after a commit, its rows indexed and deleted (waited for by the request, `waitMs` at most); a
 * drain claims its rows (a lease, `FOR UPDATE SKIP LOCKED`), so two processes never index one row together; a failure
 * releases them with a backoff and a retry (a timer, or the sweepers of any process); one at a time in a process. The
 * index out of reach marks the side `down` until a probe answers; a drain past the commit's wait marks it `degraded`
 * until it ends. The whole story is told in `backend/persistence_backend.ts`.
 */
import { isOffline, type PetshopRepo } from 'petshop-backend-domain';
import type { SqlExecutor } from 'wdc-persistence-sql';
import { outbox, OutboxChanges } from '../base/search_outbox';
import { pause, retriedOnce } from '../base/offline_guard';
import { settlesWithin, type DrainResult, type DrainScope, type Lagging } from './drain_scope';
import type { SearchSideState } from './search_side_state';

/** How often a commit's drain asks whether another process indexed its rows. */
const CLAIMED_POLL_MS = 20;

/**
 * How long a fresh row (never attempted) is due before the sweeper takes it: a commit drains its own rows right after
 * it, so the sweeper leaves them to it (the request would otherwise wait for another process) and takes what is left.
 */
const SWEEP_GRACE_MS = 1_000;

/** The outbox's drains, the sweeper, and the side's `down` and `degraded` states. */
export class OutboxDrainer {
  /** A commit's drain left to the build or to the drain running: drain once more after them. */
  again = false;
  /** The outbox's drain running or queued, if any (one at a time). */
  #draining: Promise<void> | undefined;
  /** The retry of the outbox's rows, scheduled. */
  #retry: { readonly at: number; readonly timer: ReturnType<typeof setTimeout> } | undefined;
  /** The outbox's sweeper, running. */
  #sweeper: ReturnType<typeof setInterval> | undefined;
  /**
   * When this process's sweeps resume after its drain failed to index (`Date.now()`): one sweep past the rows' backoff.
   * Without it the process that failed takes the rows back as they fall due — the backoff a multiple of the sweep, its
   * own sweeper ticks at that moment, every time — and the other processes' sweepers never get them.
   */
  #sweepsFrom = 0;
  /** The probes that found the side still down, in a row (the backoff of the next one, without a sweeper). */
  #downProbes = 0;
  /** A probe of a side `down` running, if any. */
  #recovering: Promise<void> | undefined;

  constructor(private readonly side: SearchSideState) {}

  /** Stops the retries and the sweeper. */
  close(): void {
    if (this.#retry) clearTimeout(this.#retry.timer);
    this.#retry = undefined;
    if (this.#sweeper) clearInterval(this.#sweeper);
    this.#sweeper = undefined;
  }

  /**
   * After a commit that reported keys (`SearchOutbox`): drains the commit's rows (`ids`), waited for by the request —
   * but not while the index is being built (the build drains it at its end), nor, on one session (the browser), while a
   * drain that takes turns with the requests runs (it would wait for this request): then once more after it.
   *
   * The request waits `waitMs` at most: past it, it answers and the drain goes on (`#lagging`), its statements from then
   * on taking turns with the requests (on one session they would join another request's transaction).
   */
  async committed(ids: readonly number[], writer: Lagging): Promise<void> {
    if (this.side.status?.state !== 'ready' || (this.side.options.searchInBackground && this.#draining)) {
      this.again = true;
      return;
    }
    const { repo, executor, release } = this.side.host.handOff();
    const drained = this.#queueDrain(repo, executor, { ids });
    // a drain that hangs (a cluster that accepts and never answers) holds the request no longer than the budget
    if (await settlesWithin(drained, this.side.outbox('waitMs'))) {
      await drained;
      return;
    }
    release();
    // the writer's repo reads SQL from now on (it read the index until its commit); the next repos too, while degraded
    writer.lagging = true;
    this.#lagging();
    drained.then(
      () => this.#caughtUp(),
      (caught: unknown) => {
        console.warn('[pet shop] the search outbox was not drained.', caught);
        this.#caughtUp();
      },
    );
  }

  /**
   * A commit's drain past its budget: the side is `degraded` — the repos read SQL (so the person reads the write) and
   * the commits do not wait — until the drain ends (`#caughtUp`), or fails out of reach and marks it `down`.
   */
  #lagging(): void {
    const status = this.side.status;
    if (this.side.closed || status?.state !== 'ready') return;
    this.side.status = { ...status, state: 'degraded' };
    console.warn(
      `[pet shop] the search index took more than ${this.side.outbox('waitMs')} ms to index a commit; the lists answer over SQL until it catches up.`,
    );
  }

  /** The drain of a side `degraded` ended: the rows left meanwhile drained, then `ready` (`#settle`). */
  #caughtUp(): void {
    if (this.side.closed || this.#recovering || this.side.status?.state !== 'degraded') return;
    this.#recovering = this.#settle('degraded').finally(() => (this.#recovering = undefined));
  }

  /**
   * Back to `ready` from `from` (`degraded`: the late drain ended; `down`: a probe answered): every row free drained
   * first — again while commits leave more (they do not wait meanwhile) — so a read of the index from then on finds
   * every write made in between. A drain that finds the index out of reach leaves it `down`; a state changed meanwhile
   * (down, a restore's build) is left as it is.
   */
  async #settle(from: 'degraded' | 'down'): Promise<void> {
    const { repo, executor } = this.side.host.background();
    for (;;) {
      this.again = false;
      const drained = await this.#queueDrain(repo, executor, { all: true }).catch((caught: unknown): DrainResult => {
        console.warn('[pet shop] the search outbox was not drained.', caught);
        return 'failed';
      });
      if (this.side.closed || this.side.status?.state !== from || drained === 'offline') return;
      if (!this.again) break;
    }
    this.side.status = { ...this.side.status!, state: 'ready' };
    console.info(
      from === 'down' ? '[pet shop] the search index answers again; the outbox drained.' : '[pet shop] the search index caught up; the lists read it again.',
    );
  }

  /** Drains the outbox after the drain running, if any (one at a time); then once more if a commit asked meanwhile. */
  #queueDrain(repo: PetshopRepo, executor: SqlExecutor, scope: DrainScope): Promise<DrainResult> {
    const run = (this.#draining ?? Promise.resolve()).then(() => this.drain(repo, executor, scope));
    const tracked: Promise<void> = run
      .then(
        () => undefined,
        () => undefined,
      )
      .finally(() => {
        if (this.#draining !== tracked) return;
        this.#draining = undefined;
        if (this.again && this.side.status?.state === 'ready') {
          this.again = false;
          this.#drainInBackground();
        }
      });
    this.#draining = tracked;
    return run;
  }

  /**
   * A drain of the rows due, of any process, with the backend's own repo (a retry, a sweep, or one more after a drain):
   * not waited for.
   */
  #drainInBackground(graceMs = 0): void {
    if (!this.side.closed && this.side.status?.state === 'down') return this.#recover();
    if (this.side.closed || this.side.status?.state !== 'ready') return;
    const { repo, executor } = this.side.host.background();
    this.#queueDrain(repo, executor, { all: false, graceMs }).catch((caught: unknown) => console.warn('[pet shop] the search outbox was not drained.', caught));
  }

  /**
   * Claims rows of the outbox (`scope`) through `repo`, a step at a time, indexes them and deletes them. A failure to
   * index releases them: their attempts counted, their next one put off by the backoff, and a retry scheduled. A
   * commit's own rows that another process claimed are waited for (up to the lease), so the request reads its write.
   * Answers whether every row claimed was indexed, or how it failed.
   */
  async drain(repo: PetshopRepo, executor: SqlExecutor, scope: DrainScope): Promise<DrainResult> {
    const search = this.side.search;
    const step = this.side.outbox('step');
    const lease = this.side.outbox('leaseMs');
    const own = 'ids' in scope ? scope.ids : undefined;
    const until = Date.now() + lease;
    for (;;) {
      // a commit's own rows are due at once (or put off by a failure: then left to its retry)
      const rows = await outbox.claim(executor, step, lease, 'all' in scope && scope.all, own, 'all' in scope ? scope.graceMs : 0);
      if (rows.length > 0) {
        const ids = rows.map((row) => row.id);
        try {
          // a passing error of the cluster: once more, after a short pause
          await retriedOnce(() => search.changed(repo, new OutboxChanges(rows)));
        } catch (caught) {
          const attempt = Math.max(...rows.map((row) => row.attempts)) + 1;
          const delay = this.side.backoff(attempt);
          await outbox.failed(executor, ids, delay, caught instanceof Error ? caught.message : String(caught));
          // out of reach: the side is down until a probe finds it again (the sweeper's, or the timer's)
          const offline = isOffline(caught);
          if (offline) this.down(caught);
          // the others first: one of their sweeps comes between the rows falling due and this process's next one (out
          // of reach, this process claims nothing until a probe answers)
          else if (this.side.outbox('sweepMs') > 0) this.#sweepsFrom = Math.max(this.#sweepsFrom, Date.now() + delay + this.side.outbox('sweepMs'));
          console.warn(`[pet shop] ${rows.length} key(s) of the search outbox not indexed (attempt ${attempt}); again in ${delay} ms.`, caught);
          // the sweepers retry them when due (any process's); without one, this process does
          if (this.side.outbox('sweepMs') <= 0) this.#retryIn(delay);
          return offline ? 'offline' : 'failed';
        }
        await outbox.done(executor, ids);
        if (rows.length === step) continue;
      }
      if (own === undefined || Date.now() >= until || (await outbox.claimed(executor, own)) === 0) return 'drained';
      await pause(CLAIMED_POLL_MS);
    }
  }

  /** The index out of reach (a drain's write or a read): SQL answers and the commits do not wait, until a probe finds it. */
  down(caught: unknown): void {
    const status = this.side.status;
    if (this.side.closed || (status?.state !== 'ready' && status?.state !== 'degraded')) return;
    this.side.status = { ...status, state: 'down' };
    this.#downProbes = 0;
    console.error('[pet shop] the search index is out of reach; the lists answer over SQL until it answers again.', caught);
    // the sweeper probes on its rounds; without one, a timer
    if (this.side.outbox('sweepMs') <= 0) this.#retryIn(this.side.backoff(1));
  }

  /** Probes a side `down` (one probe at a time): answered, it is `ready` again and every row is drained. */
  #recover(): void {
    if (this.#recovering) return;
    const search = this.side.search;
    const run = async () => {
      try {
        await search.probe?.();
      } catch {
        this.#downProbes++;
        if (this.side.outbox('sweepMs') <= 0) this.#retryIn(this.side.backoff(this.#downProbes + 1));
        return;
      }
      if (this.side.closed || this.side.status?.state !== 'down') return;
      await this.#settle('down');
    };
    this.#recovering = run().finally(() => (this.#recovering = undefined));
  }

  /** Schedules a drain of the outbox in `delay` ms (unless one comes sooner). */
  #retryIn(delay: number): void {
    if (this.side.closed) return;
    const at = Date.now() + delay;
    if (this.#retry && this.#retry.at <= at) return;
    if (this.#retry) clearTimeout(this.#retry.timer);
    const timer = setTimeout(() => {
      this.#retry = undefined;
      this.#drainInBackground();
    }, delay) as ReturnType<typeof setTimeout> & { unref?: () => void };
    timer.unref?.();
    this.#retry = { at, timer };
  }

  /**
   * Starts the sweeper (once, with the index ready): every `sweepMs`, a drain of the rows due of any process — due for a
   * second at least (`SWEEP_GRACE_MS`: a commit's own are its drain's).
   */
  sweep(): void {
    const every = this.side.outbox('sweepMs');
    if (this.side.closed || this.#sweeper || every <= 0) return;
    // a sweep while a drain runs or waits, or while the rows this process failed to index are left to the others: none
    const timer = setInterval(
      () => (Date.now() < this.#sweepsFrom ? undefined : (this.#draining ?? this.#recovering ?? this.#drainInBackground(SWEEP_GRACE_MS))),
      every,
    ) as ReturnType<typeof setInterval> & { unref?: () => void };
    timer.unref?.();
    this.#sweeper = timer;
  }
}
