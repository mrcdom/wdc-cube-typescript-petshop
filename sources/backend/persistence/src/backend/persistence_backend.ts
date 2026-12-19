/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The SQL backend: the repositories over the database's executor (with the `DataGuard` in front, `open_repo.ts`), its
 * transactions and the demo controls (`demo_controls.ts`). The database (`SqlDatabase`) is a Node connection pool
 * (`petshop-backend-persistence/node`: PostgreSQL in Nest, PGlite in the tests) or one PGlite session (`pgliteDatabase`:
 * the browser), which also says how requests are served (side by side, or one at a time). At startup (`ready`), it
 * applies the migrations and, with an empty database (or a seed of another version), loads the core's seed
 * (`demo_seed.ts`). Restoring the demo empties the tables and reloads the seed with today's anchor, in one transaction.
 *
 * With a search side (`search`), the lists of products, customers and pets read the index (`PetshopRepo.productList`,
 * `customerList`, `petList`), and so do the dashboard's and the reports' aggregates when it holds the sales and the
 * visits (`PetshopRepo.analytics`: Elasticsearch; SQL otherwise, `SqlAnalytics`). The index is prepared at the start
 * (created when missing, built when empty or of another version) and built again after a seed's load and a demo
 * restore (`search_side/search_builder.ts`).
 *
 * **Keeping it in step: a transactional outbox** (`search_side/outbox_drainer.ts`). The repositories report the keys
 * they touch as rows of `search_outbox`, in the write's transaction (`SearchOutbox`): a rolled-back write leaves none.
 * After the commit the commit's rows are indexed and deleted (`drain`), waited for by the request, so the next screen
 * reads its own write. A drain claims the rows it indexes (a lease, `claimed_until`, taken with `FOR UPDATE SKIP
 * LOCKED`): two processes over one database never index the same row together, and a request whose rows another
 * process claimed waits for it to index them. A failure to index releases them: their attempts are counted, their next
 * one put off (a backoff, `searchRetry`), and a retry is scheduled; a sweeper (`searchOutbox.sweepMs`, on the server)
 * drains the rows due of any process, so a failure of one is retried by any of them — the process that failed sweeps
 * again only one sweep past the backoff, so the others' sweepers take the rows first; the start drains every row free
 * (another process's, or before a restart). Drains run one at a time in a process.
 *
 * **The index down after the start.** The drains' writes and the readers fail at once when the engine is out of reach
 * (`OfflineException`: the requests have no retries, `elasticSearch`). A failure that may pass (not a timeout) is sent
 * once more after a short pause (`retriedOnce`, the readers' guard): one passing error changes nothing. Failing again,
 * the side is `down`: the repos read SQL, as at a start that failed; a commit does not wait for a drain (its rows stay
 * in the outbox) and answers at once; the read that found it fails, and its action runs again over SQL (`ApiImpl`).
 * The sweeper (or, without one, the backoff's timer) probes the engine (`SearchBackend.probe`); once it answers, the
 * side is `ready` again and every row is drained. While `down`, a person reads their writes (over SQL) but the lists'
 * order, search and counts are SQL's — the same answers.
 *
 * **A cluster that hangs.** A commit waits for its drain at most `searchOutbox.waitMs` (500 ms); past it the request
 * answers and the side is `degraded`: the repos read SQL (the person reads the write) and the commits do not wait,
 * until the drain ends (`ready`) or fails out of reach (`down`).
 *
 * **Built in the background.** In the browser (`searchInBackground`) the start does not wait for the index, so the
 * first screen does not either; on the server the start waits, but when the build fails (Elasticsearch down) the server
 * starts anyway and builds it in the background, retrying with a backoff until it answers. Until it is built, the repos
 * read SQL (the same answers) and the writes' rows wait in the outbox; at the end of the build they are drained, then
 * the repos opened from that moment read the index. In the browser the build's statements take turns with the
 * requests, one at a time (`SqlDatabase.serve`), so a request waits for one statement, not for the build, and a
 * request never waits for a drain that takes turns. A restore builds it again the same way. `demo.search()` says where
 * it stands.
 */
import type { DemoControl, DemoState, FileStore, PetshopBackend, PetshopRepo, RepoContext, SearchStatus } from 'petshop-backend-domain';
import type { TransactionService } from 'wdc-persistence-domain';
import { DataGuard, type SqlExecutor } from 'wdc-persistence-sql';
import { SearchOutbox } from '../base/search_outbox';
import type { SqlDatabase } from '../database/sql_database';
import type { Lagging } from '../search_side/drain_scope';
import { OutboxDrainer } from '../search_side/outbox_drainer';
import { SearchBuilder } from '../search_side/search_builder';
import { SearchSideState } from '../search_side/search_side_state';
import { demoControls } from './demo_controls';
import { bootDemo } from './demo_seed';
import { openRepo, type RepoSources } from './open_repo';
import type { PersistenceBackendOptions } from './persistence_backend_options';
import { sqlFileStore } from './sql_file_store';

const localToday = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};

/** The search side's parts (with one). */
interface SearchSide {
  readonly state: SearchSideState;
  readonly drainer: OutboxDrainer;
  readonly builder: SearchBuilder;
}

/** The SQL backend. */
export class PersistenceBackend implements PetshopBackend {
  readonly transactions: TransactionService;
  /** The repositories' executor: the database's (in the current transaction, or on its own), guarded. */
  readonly executor: SqlExecutor;
  /** File contents: `file_contents` (`bytea`). */
  readonly files: FileStore;
  readonly demo: DemoControl;
  readonly #database: SqlDatabase;
  readonly #options: PersistenceBackendOptions;
  readonly #side: SearchSide | undefined;
  readonly #sources: RepoSources;
  #state: Promise<DemoState> | undefined;

  constructor(options: PersistenceBackendOptions) {
    this.#options = options;
    this.#database = options.database;
    this.transactions = options.database.transactions;
    this.executor = DataGuard.wrap(options.database.executor);
    this.files = sqlFileStore(this.executor);
    if (options.search) {
      const state = new SearchSideState(options.search, options, {
        executor: this.executor,
        system: () => this.#system(),
        background: () => this.#background(),
        handOff: () => this.#handOff(),
      });
      const drainer = new OutboxDrainer(state);
      this.#side = { state, drainer, builder: new SearchBuilder(state, drainer) };
    }
    const side = this.#side;
    this.#sources = {
      transactions: this.transactions,
      files: this.files,
      // SQL answers until the index is ready (built in the background, or again after a build that failed)
      searchReaders: (repo) => (side && side.state.status?.state === 'ready' ? side.state.search.open(repo) : undefined),
      searchDown: (caught) => side?.drainer.down(caught),
    };
    this.demo = demoControls({
      transactions: this.transactions,
      executor: this.executor,
      ready: () => this.#ready(),
      restored: (state) => (this.#state = Promise.resolve(state)),
      today: () => this.#today(),
      searchRestored: async () => side?.builder.restored(),
      searchStatus: () => side?.state.status,
    });
  }

  #today(): string {
    return this.#options.today?.() ?? localToday();
  }

  // :: PetshopBackend

  async ready(): Promise<void> {
    await this.#ready();
  }

  #ready(): Promise<DemoState> {
    this.#state ??= this.#start().catch((caught: unknown) => {
      this.#state = undefined;
      throw caught;
    });
    return this.#state;
  }

  serve<T>(work: () => Promise<T>): Promise<T> {
    return this.#database.serve(async () => {
      await this.#ready();
      return work();
    });
  }

  open(context: RepoContext): PetshopRepo {
    const writer: Lagging = { lagging: false };
    const side = this.#side;
    const outboxOf = side && new SearchOutbox(this.transactions, (ids) => side.drainer.committed(ids, writer));
    return openRepo(this.#sources, context, outboxOf, this.executor, writer);
  }

  /** Stops the search side's retries, the outbox's sweeper and a background build (the host stops). */
  close(): void {
    if (!this.#side) return;
    this.#side.state.closed = true;
    this.#side.drainer.close();
  }

  /** Waits for the search side's background build (right away when built, or without one). */
  async searchBuilt(): Promise<SearchStatus | undefined> {
    await this.#ready();
    return this.#side?.builder.built();
  }

  // :: Startup

  /** Boots the database (`demo_seed.ts`), then prepares the search side (`SearchBuilder.start`). */
  async #start(): Promise<DemoState> {
    const { state, seeded } = await bootDemo(this.transactions, this.executor, () => this.#today(), this.#options.config);
    await this.#side?.builder.start(seeded);
    return state;
  }

  // :: The repos of the backend's own work

  /** The repo of the backend's own work (the index's builds): no user, the default language. */
  #system(): PetshopRepo {
    return this.open(this.#systemContext());
  }

  /**
   * The repo of the backend's work in the background (a build, a drain of the outbox) and its executor: each statement
   * takes its turn with the requests (`SqlDatabase.serve`: on one PGlite session, outside any request's transaction), and
   * its reads report nothing.
   */
  #background(): { repo: PetshopRepo; executor: SqlExecutor } {
    const database = this.#database;
    const executor = DataGuard.wrap({ query: (sql, params) => database.serve(() => database.executor.query(sql, params)) });
    return { repo: openRepo(this.#sources, this.#systemContext(), undefined, executor), executor };
  }

  /**
   * The repo of a commit's drain and its executor: its statements run on the request's turn until `release` (the
   * request answered before the drain ended), then take their turns with the requests, as `#background`'s.
   */
  #handOff(): { repo: PetshopRepo; executor: SqlExecutor; release: () => void } {
    const database = this.#database;
    let own = true;
    const executor = DataGuard.wrap({
      query: (sql, params) => (own ? database.executor.query(sql, params) : database.serve(() => database.executor.query(sql, params))),
    });
    return { repo: openRepo(this.#sources, this.#systemContext(), undefined, executor), executor, release: () => (own = false) };
  }

  #systemContext(): RepoContext {
    return { locale: 'en-US', today: () => this.#today(), now: () => `${this.#today()}T00:00`, user: null };
  }
}
