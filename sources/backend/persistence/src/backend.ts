/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The SQL backend: the repositories over the database's executor (with the `DataGuard` in front), its transactions and
 * the demo controls. The database (`SqlDatabase`) is a Node connection pool (`petshop-backend-persistence/node`:
 * PostgreSQL in Nest, PGlite in the tests) or one PGlite session (`pgliteDatabase`: the browser), which also says how
 * requests are served (side by side, or one at a time). At startup (`ready`), it applies the migrations and, with an
 * empty database (or a seed of another version), loads the core's seed. Restoring the demo empties the tables and
 * reloads the seed with today's anchor, in one transaction.
 *
 * With a search side (`search`), the lists of products, customers and pets read the index (`PetshopRepo.productList`,
 * `customerList`, `petList`), and so do the dashboard's and the reports' aggregates when it holds the sales and the
 * visits (`PetshopRepo.analytics`: Elasticsearch; SQL otherwise, `SqlAnalytics`). The index is prepared at the start
 * (created when missing, built when empty or of another version) and built again after a seed's load and a demo
 * restore.
 *
 * **Keeping it in step: a transactional outbox.** The repositories report the keys they touch as rows of
 * `search_outbox`, in the write's transaction (`SearchOutbox`): a rolled-back write leaves none. After the commit the
 * commit's rows are indexed and deleted (`#drain`), waited for by the request, so the next screen reads its own write.
 * A drain claims the rows it indexes (a lease, `claimed_until`, taken with `FOR UPDATE SKIP LOCKED`): two processes
 * over one database never index the same row together, and a request whose rows another process claimed waits for it
 * to index them. A failure to index releases them: their attempts are counted, their next one put off (a backoff,
 * `searchRetry`), and a retry is scheduled; a sweeper (`searchOutbox.sweepMs`, on the server) drains the rows due of
 * any process, so a failure of one is retried by any of them — the process that failed sweeps again only one sweep past
 * the backoff, so the others' sweepers take the rows first; the start drains every row free (another process's, or
 * before a restart). Drains run one at a time in a process.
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
import {
  DEFAULT_CONFIG,
  type CollectionName,
  type RepoContext,
  type DemoConfig,
  type DemoState,
  type IndexBuilt,
  type FileStore,
  type PetshopBackend,
  type CustomerListRepository,
  type PetListRepository,
  type PetshopAnalytics,
  type PetshopRepo,
  type ProductListRepository,
  type SearchBackend,
  type SearchStatus,
  type StoredBlob,
  isOffline,
} from 'petshop-backend-domain';
import { generate, SEED_VERSION } from 'petshop-backend-seed';
import { createApi, type PetshopApi, type ServerOptions } from 'petshop-backend-business';
import type { TransactionService } from 'wdc-persistence-domain';
import { DataGuard, insertInto, select, sql, update, type SqlExecutor } from 'wdc-persistence-sql';
import { BreedRepositoryImpl } from './breed/breed_repository_impl';
import { CampaignRepositoryImpl } from './campaign/campaign_repository_impl';
import { CategoryRepositoryImpl } from './category/category_repository_impl';
import { CashRegisterRepositoryImpl } from './cash_register/cash_register_repository_impl';
import { CustomerRepositoryImpl } from './customer/customer_repository_impl';
import { EN_DEMO_META } from './demo/en_demo_meta';
import { EN_FILE_CONTENT } from './file_record/en_file_content';
import { FileRecordRepositoryImpl } from './file_record/file_record_repository_impl';
import { ServiceRepositoryImpl } from './service/service_repository_impl';
import { VisitRepositoryImpl } from './visit/visit_repository_impl';
import { MedicalNoteRepositoryImpl } from './medical_note/medical_note_repository_impl';
import { migrate } from './migrations';
import { PetRepositoryImpl } from './pet/pet_repository_impl';
import { ProductRepositoryImpl } from './product/product_repository_impl';
import { SaleRepositoryImpl } from './sale/sale_repository_impl';
import { SpeciesRepositoryImpl } from './species/species_repository_impl';
import { StockLevelRepositoryImpl } from './stock_level/stock_level_repository_impl';
import { StockMovementRepositoryImpl } from './stock_movement/stock_movement_repository_impl';
import { UnitRepositoryImpl } from './unit/unit_repository_impl';
import { VaccineRepositoryImpl } from './vaccine/vaccine_repository_impl';
import { PasswordRepositoryImpl } from './user/password_repository_impl';
import { UserRepositoryImpl } from './user/user_repository_impl';
import { SupplierRepositoryImpl } from './supplier/supplier_repository_impl';
import { PurchaseOrderRepositoryImpl } from './purchase_order/purchase_order_repository_impl';
import type { SqlDatabase } from './database/sql_database';
import { loadSeed } from './load-seed';
import { LOAD_ORDER } from './tables';
import { outbox, OutboxChanges, SearchOutbox } from './base/search_outbox';
import { offlineGuard, pause, retriedOnce } from './base/offline_guard';
import { SqlAnalytics } from './analytics/sql_analytics';

/** Options of the SQL backend. */
export interface PersistenceBackendOptions {
  /** The database: `nodeDatabase(pool)` (petshop-backend-persistence/node) or `pgliteDatabase(session)`. */
  database: SqlDatabase;
  /** Today's date (`YYYY-MM-DD`) for the seed anchor; default: the local clock. */
  today?: () => string;
  /** Initial demo configuration (the one stored in the database wins). */
  config?: Partial<DemoConfig>;
  /**
   * The search side (petshop-backend-search): an index beside SQL that answers the lists of products, customers and
   * pets, kept in step with the writes. Absent: everything over SQL.
   */
  search?: SearchBackend;
  /**
   * Whether the search side is built after the start, in the background (the browser): see the file's comment.
   * Default: the start waits for it (the server, the tests).
   */
  searchInBackground?: boolean;
  /** Called at the end of each build of the search side (ready or failed): the browser host logs its times. */
  onSearchBuilt?: (status: SearchStatus) => void;
  /**
   * The retries of the search side — of a build that failed, and of the outbox's rows whose indexing failed: the first
   * after `firstMs`, each next one twice as late, up to `maxMs`. Default: 1 s and 60 s.
   */
  searchRetry?: { readonly firstMs?: number; readonly maxMs?: number };
  /**
   * The outbox's drains: how many rows one claims and indexes at a time (`step`, 5 000), how long a claim holds them
   * (`leaseMs`, 60 s: a process that stopped mid-drain leaves them to the others after it), and how often the sweeper
   * drains the rows due of any process (`sweepMs`: 5 s on the server; 0, none — the default in the browser, where one
   * page holds the database). With a sweeper, a failure's retries are the sweepers', of any process; without, a timer
   * of this one's. How long a commit waits for its own drain (`waitMs`, 500 ms): past it the request answers and the
   * side is `degraded` (the repos read SQL, so the person still reads the write) until the drain ends.
   */
  searchOutbox?: { readonly step?: number; readonly leaseMs?: number; readonly sweepMs?: number; readonly waitMs?: number };
}

/**
 * The outbox's defaults (`PersistenceBackendOptions.searchOutbox`). `waitMs`: a drain on a cluster that answers takes
 * a few tens of milliseconds (one bulk with `refresh: 'wait_for'`), well under it; a cluster that hangs holds the
 * request no longer than that, against the 5 s of the requests' timeout.
 */
const OUTBOX = { step: 5_000, leaseMs: 60_000, sweepMs: 5_000, waitMs: 500 } as const;

/** How often a commit's drain asks whether another process indexed its rows. */
const CLAIMED_POLL_MS = 20;

/**
 * How long a fresh row (never attempted) is due before the sweeper takes it: a commit drains its own rows right after
 * it, so the sweeper leaves them to it (the request would otherwise wait for another process) and takes what is left.
 */
const SWEEP_GRACE_MS = 1_000;

/** What a drain claims: every row free, the rows due (for `graceMs` at least), or a commit's own. */
type DrainScope = { readonly all: boolean; readonly graceMs?: number } | { readonly ids: readonly number[] };

/** How a drain ended: every row claimed indexed, a failure, or the index out of reach. */
type DrainResult = 'drained' | 'failed' | 'offline';

/** Whether a repo's own commit outran its wait for the drain: its lists read SQL from then on. */
interface Lagging {
  lagging: boolean;
}

/** Whether `work` settles within `ms` (its failure is the caller's); the timer cleared either way. */
async function settlesWithin(work: Promise<unknown>, ms: number): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<false>((resolve) => (timer = setTimeout(() => resolve(false), ms)));
  try {
    return await Promise.race([work.then(() => true), late]);
  } finally {
    clearTimeout(timer);
  }
}

const localToday = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};

/** The SQL backend. */
export class PersistenceBackend implements PetshopBackend {
  readonly transactions: TransactionService;
  /** The repositories' executor: the database's (in the current transaction, or on its own), guarded. */
  readonly executor: SqlExecutor;
  readonly #database: SqlDatabase;
  readonly #options: PersistenceBackendOptions;
  readonly #search: SearchBackend | undefined;
  #state: Promise<DemoState> | undefined;
  /** Where the search side stands (with one). */
  #searchStatus: SearchStatus | undefined;
  /** The background build running, if any. */
  #building: Promise<SearchStatus> | undefined;
  /** A restore during a background build: build again from the start. */
  #restart = false;
  /** The builds that failed in a row (the backoff of the next one). */
  #buildFailures = 0;
  /** The outbox's drain running or queued, if any (one at a time). */
  #draining: Promise<void> | undefined;
  /** A commit's drain left to the build or to the drain running: drain once more after them. */
  #again = false;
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
  /** Stopped (`close`): no retry, sweep or background build any more. */
  #closed = false;
  /** The probes that found the side still down, in a row (the backoff of the next one, without a sweeper). */
  #downProbes = 0;
  /** A probe of a side `down` running, if any. */
  #recovering: Promise<void> | undefined;

  constructor(options: PersistenceBackendOptions) {
    this.#options = options;
    this.#database = options.database;
    this.#search = options.search;
    this.transactions = options.database.transactions;
    this.executor = DataGuard.wrap(options.database.executor);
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
    const outboxOf = this.#search && new SearchOutbox(this.transactions, (ids) => this.#committed(ids, writer));
    return this.#open(context, outboxOf, this.executor, writer);
  }

  /** Stops the search side's retries, the outbox's sweeper and a background build (the host stops). */
  close(): void {
    this.#closed = true;
    if (this.#retry) clearTimeout(this.#retry.timer);
    this.#retry = undefined;
    if (this.#sweeper) clearInterval(this.#sweeper);
    this.#sweeper = undefined;
  }

  /** Waits for the search side's background build (right away when built, or without one). */
  async searchBuilt(): Promise<SearchStatus | undefined> {
    await this.#ready();
    while (this.#building) {
      const building = this.#building;
      await building;
      // a restore may have started another one meanwhile
      if (this.#building === building) break;
    }
    return this.#searchStatus;
  }

  /**
   * The repo of a context over `executor`, its writes reported to `written` (shared by the languages of one request);
   * its lists read SQL once its own commit outran the wait for the drain (`writer`).
   */
  #open(context: RepoContext, written: SearchOutbox | undefined, executor: SqlExecutor, writer?: Lagging): PetshopRepo {
    const products = new ProductRepositoryImpl(executor, context, written);
    const customers = new CustomerRepositoryImpl(executor, context, written);
    const pets = new PetRepositoryImpl(executor, context, written);
    let productList: ProductListRepository = products;
    let customerList: CustomerListRepository = customers;
    let petList: PetListRepository = pets;
    let analytics: PetshopAnalytics | undefined;
    let sqlAnalytics: PetshopAnalytics | undefined;
    const lagging = () => writer?.lagging === true;
    const repo: PetshopRepo = {
      context,
      transactions: this.transactions,
      files: this.files,
      units: new UnitRepositoryImpl(executor, context, written),
      species: new SpeciesRepositoryImpl(executor, context, written),
      breeds: new BreedRepositoryImpl(executor, context, written),
      customers,
      get customerList() {
        return lagging() ? customers : customerList;
      },
      pets,
      get petList() {
        return lagging() ? pets : petList;
      },
      vaccines: new VaccineRepositoryImpl(executor, context, written),
      medicalNotes: new MedicalNoteRepositoryImpl(executor, context, written),
      fileRecords: new FileRecordRepositoryImpl(executor, context, written),
      users: new UserRepositoryImpl(executor, context, written),
      passwords: new PasswordRepositoryImpl(executor, context, written),
      campaigns: new CampaignRepositoryImpl(executor, context, written),
      services: new ServiceRepositoryImpl(executor, context, written),
      visits: new VisitRepositoryImpl(executor, context, written),
      suppliers: new SupplierRepositoryImpl(executor, context, written),
      purchaseOrders: new PurchaseOrderRepositoryImpl(executor, context, written),
      categories: new CategoryRepositoryImpl(executor, context, written),
      products,
      get productList() {
        return lagging() ? products : productList;
      },
      stock: new StockLevelRepositoryImpl(executor, context, written),
      stockMovements: new StockMovementRepositoryImpl(executor, context, written),
      sales: new SaleRepositoryImpl(executor, context, written),
      cashRegisters: new CashRegisterRepositoryImpl(executor, context, written),
      get analytics() {
        // set right after the repo is built
        return lagging() ? (sqlAnalytics ??= new SqlAnalytics(repo)) : analytics!;
      },
      withLocale: (other) => this.#open({ ...context, locale: other }, written, executor, writer),
    };
    // SQL answers until the index is ready (built in the background, or again after a build that failed)
    const readers = this.#search && this.#searchStatus?.state === 'ready' ? this.#search.open(repo) : undefined;
    // a read that finds the index out of reach marks the side down: the next repos read SQL
    const guard = <T extends object>(reader: T): T => offlineGuard(reader, (caught) => this.#searchDown(caught));
    if (readers) [productList, customerList, petList] = [guard(readers.productList), guard(readers.customerList), guard(readers.petList)];
    // the facts' aggregates: the index when the search side holds them (Elasticsearch), SQL otherwise
    analytics = readers?.analytics ? guard(readers.analytics) : new SqlAnalytics(repo);
    return repo;
  }

  /** File contents: `file_contents` (`bytea`). */
  readonly files: FileStore = {
    put: async (blob: StoredBlob): Promise<void> => {
      const c = EN_FILE_CONTENT;
      // prettier-ignore
      await insertInto(c)
        .set(c.ID,   blob.id)
        .set(c.TYPE, blob.type)
        .set(c.DATA, new Uint8Array(blob.data))
        .onConflict(c.ID)
        .doUpdate((row, excluded) => row.set(c.TYPE, excluded(c.TYPE)).set(c.DATA, excluded(c.DATA)))
        .execute(this.executor);
    },
    get: async (id: number): Promise<StoredBlob | undefined> => {
      const c = EN_FILE_CONTENT;
      const row = await select(c.TYPE, c.DATA).from(c).where(c.ID.eq(id)).fetchOne(this.executor);
      if (!row) return undefined;
      const bytes = row['data'] as Uint8Array;
      return { id, type: String(row['type']), data: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer };
    },
  };

  readonly demo = {
    state: (): Promise<DemoState> => this.#ready(),
    setConfig: async (config: DemoConfig): Promise<void> => {
      const state = await this.#ready();
      const m = EN_DEMO_META;
      await this.transactions.required(() => update(m).set(m.CONFIG, json(config)).where(m.ID.eq(1)).execute(this.executor));
      state.config = config;
    },
    restore: async (): Promise<DemoState> => {
      const { config } = await this.#ready();
      const state = await this.transactions.required(() => this.#seed(this.#today(), config));
      this.#state = Promise.resolve(state);
      if (this.#search) {
        // a build running or waiting for its retry: it builds again from the start
        if (this.#building) this.#restart = true;
        else if (this.#options.searchInBackground) this.#buildInBackground(true);
        else await this.#rebuildNow();
      }
      return state;
    },
    counts: async (): Promise<Record<CollectionName, number>> => {
      await this.#ready();
      const { rows } = await this.executor.query(`SELECT ${LOAD_ORDER.map((name) => `(SELECT count(*) FROM ${name}) AS ${name}`).join(', ')}`, []);
      const counts = {} as Record<CollectionName, number>;
      for (const name of LOAD_ORDER) counts[name] = Number(rows[0]?.[name] ?? 0);
      return counts;
    },
    storage: async (): Promise<{ changes: number; blobBytes: number }> => {
      await this.#ready();
      const { rows } = await this.executor.query(
        `SELECT (SELECT count(*) FROM demo_change) AS changes, (SELECT coalesce(sum(octet_length(data)), 0) FROM file_contents) AS bytes`,
        [],
      );
      return { changes: Number(rows[0]?.['changes'] ?? 0), blobBytes: Number(rows[0]?.['bytes'] ?? 0) };
    },
    search: (): SearchStatus | undefined => this.#searchStatus,
  };

  // :: Startup and loading

  /**
   * Boots the database, then prepares the search side: built again when the seed was loaded now; in the background
   * (`searchInBackground`), not waited for; on the server, waited for, and in the background when it fails.
   */
  async #start(): Promise<DemoState> {
    const { state, seeded } = await this.#boot();
    const search = this.#search;
    if (search && this.#options.searchInBackground) {
      this.#buildInBackground(seeded);
    } else if (search) {
      this.#searchStatus = { engine: search.engine, facts: search.facts, state: 'building', indexes: [], ms: 0 };
      const started = performance.now();
      try {
        const repo = this.#system();
        const indexes = await (seeded ? search.rebuild(repo) : search.ready(repo));
        // the rows left by another process, or before a restart
        await this.#drain(repo, this.executor, { all: true });
        this.#searched(indexes, started);
      } catch (caught) {
        this.#buildFailed(caught, started);
        this.#buildInBackground(seeded, this.#backoff(this.#buildFailures));
      }
    }
    return state;
  }

  /** A restore's build on the server (waited for): in the background when it fails. */
  async #rebuildNow(): Promise<void> {
    const started = performance.now();
    try {
      this.#searched(await this.#search!.rebuild(this.#system()), 0);
    } catch (caught) {
      this.#buildFailed(caught, started);
      this.#buildInBackground(true, this.#backoff(this.#buildFailures));
    }
  }

  /** The search side is ready, its last build `indexes` (begun at `started`, or 0: not timed). */
  #searched(indexes: readonly IndexBuilt[], started: number): void {
    const search = this.#search!;
    const ms = started > 0 ? Math.round(performance.now() - started) : indexes.reduce((sum, built) => sum + built.ms, 0);
    this.#buildFailures = 0;
    this.#searchStatus = { engine: search.engine, facts: search.facts, state: 'ready', indexes, ms };
    this.#options.onSearchBuilt?.(this.#searchStatus);
    this.#sweep();
  }

  /** A build failed (begun at `started`): SQL answers, and the next one waits longer. */
  #buildFailed(caught: unknown, started: number): void {
    const search = this.#search!;
    this.#buildFailures++;
    const delay = this.#backoff(this.#buildFailures);
    console.error(`[pet shop] the search index was not built; the lists answer over SQL, and it is built again in ${delay} ms.`, caught);
    this.#searchStatus = { engine: search.engine, facts: search.facts, state: 'failed', indexes: [], ms: Math.round(performance.now() - started) };
    this.#options.onSearchBuilt?.(this.#searchStatus);
  }

  /** The wait before the `attempt`th retry: `firstMs`, doubled each time, up to `maxMs`. */
  #backoff(attempt: number): number {
    const first = this.#options.searchRetry?.firstMs ?? 1_000;
    const max = this.#options.searchRetry?.maxMs ?? 60_000;
    return Math.min(max, first * 2 ** Math.max(0, attempt - 1));
  }

  /**
   * Builds the search side in the background (`full`: every index, else those not ready), after `delay` ms (a retry),
   * then drains the outbox (the writes made meanwhile); the repos read it from then on. Started again from the beginning
   * by a restore during it; after a failure, again later (`#backoff`).
   */
  #buildInBackground(full: boolean, delay = 0): void {
    const search = this.#search!;
    const { repo, executor } = this.#background();
    const building = (): SearchStatus => ({ engine: search.engine, facts: search.facts, state: 'building', indexes: [], ms: 0 });
    if (delay === 0) this.#searchStatus = building();
    const run = async (): Promise<SearchStatus> => {
      for (let wait = delay; ; wait = this.#backoff(this.#buildFailures)) {
        if (wait > 0) {
          await pause(wait);
          if (this.#closed) return this.#searchStatus!;
          this.#searchStatus = building();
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
            this.#again = false;
            await this.#drain(repo, executor, { all: true });
            if (!this.#again && !this.#restart) break;
          }
          // nothing awaited since the last drain: a commit from now on drains its own rows
          this.#searched(indexes, started);
          return this.#searchStatus!;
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

  // :: The outbox

  /** An option of the outbox's drains (`searchOutbox`). */
  #outbox(name: keyof typeof OUTBOX): number {
    const own = this.#options.searchOutbox?.[name];
    if (own !== undefined) return own;
    // the browser: one page holds the database, no other process leaves rows to sweep
    return name === 'sweepMs' && this.#options.searchInBackground ? 0 : OUTBOX[name];
  }

  /**
   * After a commit that reported keys (`SearchOutbox`): drains the commit's rows (`ids`), waited for by the request —
   * but not while the index is being built (the build drains it at its end), nor, on one session (the browser), while a
   * drain that takes turns with the requests runs (it would wait for this request): then once more after it.
   *
   * The request waits `waitMs` at most: past it, it answers and the drain goes on (`#lagging`), its statements from then
   * on taking turns with the requests (on one session they would join another request's transaction).
   */
  async #committed(ids: readonly number[], writer: Lagging): Promise<void> {
    if (this.#searchStatus?.state !== 'ready' || (this.#options.searchInBackground && this.#draining)) {
      this.#again = true;
      return;
    }
    const { repo, executor, release } = this.#handOff();
    const drained = this.#queueDrain(repo, executor, { ids });
    // a drain that hangs (a cluster that accepts and never answers) holds the request no longer than the budget
    if (await settlesWithin(drained, this.#outbox('waitMs'))) {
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
    const status = this.#searchStatus;
    if (this.#closed || status?.state !== 'ready') return;
    this.#searchStatus = { ...status, state: 'degraded' };
    console.warn(`[pet shop] the search index took more than ${this.#outbox('waitMs')} ms to index a commit; the lists answer over SQL until it catches up.`);
  }

  /** The drain of a side `degraded` ended: the rows left meanwhile drained, then `ready` (`#settle`). */
  #caughtUp(): void {
    if (this.#closed || this.#recovering || this.#searchStatus?.state !== 'degraded') return;
    this.#recovering = this.#settle('degraded').finally(() => (this.#recovering = undefined));
  }

  /**
   * Back to `ready` from `from` (`degraded`: the late drain ended; `down`: a probe answered): every row free drained
   * first — again while commits leave more (they do not wait meanwhile) — so a read of the index from then on finds
   * every write made in between. A drain that finds the index out of reach leaves it `down`; a state changed meanwhile
   * (down, a restore's build) is left as it is.
   */
  async #settle(from: 'degraded' | 'down'): Promise<void> {
    const { repo, executor } = this.#background();
    for (;;) {
      this.#again = false;
      const drained = await this.#queueDrain(repo, executor, { all: true }).catch((caught: unknown): DrainResult => {
        console.warn('[pet shop] the search outbox was not drained.', caught);
        return 'failed';
      });
      if (this.#closed || this.#searchStatus?.state !== from || drained === 'offline') return;
      if (!this.#again) break;
    }
    this.#searchStatus = { ...this.#searchStatus!, state: 'ready' };
    console.info(
      from === 'down' ? '[pet shop] the search index answers again; the outbox drained.' : '[pet shop] the search index caught up; the lists read it again.',
    );
  }

  /** Drains the outbox after the drain running, if any (one at a time); then once more if a commit asked meanwhile. */
  #queueDrain(repo: PetshopRepo, executor: SqlExecutor, scope: DrainScope): Promise<DrainResult> {
    const run = (this.#draining ?? Promise.resolve()).then(() => this.#drain(repo, executor, scope));
    const tracked: Promise<void> = run
      .then(
        () => undefined,
        () => undefined,
      )
      .finally(() => {
        if (this.#draining !== tracked) return;
        this.#draining = undefined;
        if (this.#again && this.#searchStatus?.state === 'ready') {
          this.#again = false;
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
    if (!this.#closed && this.#searchStatus?.state === 'down') return this.#recover();
    if (this.#closed || this.#searchStatus?.state !== 'ready') return;
    const { repo, executor } = this.#background();
    this.#queueDrain(repo, executor, { all: false, graceMs }).catch((caught: unknown) => console.warn('[pet shop] the search outbox was not drained.', caught));
  }

  /**
   * Claims rows of the outbox (`scope`) through `repo`, a step at a time, indexes them and deletes them. A failure to
   * index releases them: their attempts counted, their next one put off by the backoff, and a retry scheduled. A
   * commit's own rows that another process claimed are waited for (up to the lease), so the request reads its write.
   * Answers whether every row claimed was indexed, or how it failed.
   */
  async #drain(repo: PetshopRepo, executor: SqlExecutor, scope: DrainScope): Promise<DrainResult> {
    const search = this.#search!;
    const step = this.#outbox('step');
    const lease = this.#outbox('leaseMs');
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
          const delay = this.#backoff(attempt);
          await outbox.failed(executor, ids, delay, caught instanceof Error ? caught.message : String(caught));
          // out of reach: the side is down until a probe finds it again (the sweeper's, or the timer's)
          const offline = isOffline(caught);
          if (offline) this.#searchDown(caught);
          // the others first: one of their sweeps comes between the rows falling due and this process's next one (out
          // of reach, this process claims nothing until a probe answers)
          else if (this.#outbox('sweepMs') > 0) this.#sweepsFrom = Math.max(this.#sweepsFrom, Date.now() + delay + this.#outbox('sweepMs'));
          console.warn(`[pet shop] ${rows.length} key(s) of the search outbox not indexed (attempt ${attempt}); again in ${delay} ms.`, caught);
          // the sweepers retry them when due (any process's); without one, this process does
          if (this.#outbox('sweepMs') <= 0) this.#retryIn(delay);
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
  #searchDown(caught: unknown): void {
    const status = this.#searchStatus;
    if (this.#closed || (status?.state !== 'ready' && status?.state !== 'degraded')) return;
    this.#searchStatus = { ...status, state: 'down' };
    this.#downProbes = 0;
    console.error('[pet shop] the search index is out of reach; the lists answer over SQL until it answers again.', caught);
    // the sweeper probes on its rounds; without one, a timer
    if (this.#outbox('sweepMs') <= 0) this.#retryIn(this.#backoff(1));
  }

  /** Probes a side `down` (one probe at a time): answered, it is `ready` again and every row is drained. */
  #recover(): void {
    if (this.#recovering) return;
    const search = this.#search!;
    const run = async () => {
      try {
        await search.probe?.();
      } catch {
        this.#downProbes++;
        if (this.#outbox('sweepMs') <= 0) this.#retryIn(this.#backoff(this.#downProbes + 1));
        return;
      }
      if (this.#closed || this.#searchStatus?.state !== 'down') return;
      await this.#settle('down');
    };
    this.#recovering = run().finally(() => (this.#recovering = undefined));
  }

  /** Schedules a drain of the outbox in `delay` ms (unless one comes sooner). */
  #retryIn(delay: number): void {
    if (this.#closed) return;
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
  #sweep(): void {
    const every = this.#outbox('sweepMs');
    if (this.#closed || this.#sweeper || every <= 0) return;
    // a sweep while a drain runs or waits, or while the rows this process failed to index are left to the others: none
    const timer = setInterval(
      () => (Date.now() < this.#sweepsFrom ? undefined : (this.#draining ?? this.#recovering ?? this.#drainInBackground(SWEEP_GRACE_MS))),
      every,
    ) as ReturnType<typeof setInterval> & { unref?: () => void };
    timer.unref?.();
    this.#sweeper = timer;
  }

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
    return { repo: this.#open(this.#systemContext(), undefined, executor), executor };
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
    return { repo: this.#open(this.#systemContext(), undefined, executor), executor, release: () => (own = false) };
  }

  #systemContext(): RepoContext {
    return { locale: 'en-US', today: () => this.#today(), now: () => `${this.#today()}T00:00`, user: null };
  }

  /** Migrates and, if needed, loads the seed (in one transaction, under the schema lock); whether it loaded it now. */
  #boot(): Promise<{ state: DemoState; seeded: boolean }> {
    return this.transactions.required(async () => {
      await migrate(this.executor);
      const m = EN_DEMO_META;
      // prettier-ignore
      const meta = await select(sql<string>`to_char(${m.ANCHOR}, 'YYYY-MM-DD')`.as('anchor'), m.SEED_VERSION, m.SEED_MS, m.CONFIG)
        .from(m)
        .where(m.ID.eq(1))
        .fetchOne(this.executor);
      if (meta && Number(meta['seed_version']) === SEED_VERSION) {
        const config = typeof meta['config'] === 'string' ? JSON.parse(meta['config']) : meta['config'];
        return {
          state: { anchor: String(meta['anchor']), seedVersion: SEED_VERSION, seedMs: Number(meta['seed_ms']), config: config as DemoConfig },
          seeded: false,
        };
      }
      // empty database, or a seed of another version: fresh load (the stored configuration applies)
      const stored = meta ? ((typeof meta['config'] === 'string' ? JSON.parse(meta['config']) : meta['config']) as DemoConfig) : undefined;
      return { state: await this.#seed(this.#today(), { ...DEFAULT_CONFIG, ...this.#options.config, ...stored }), seeded: true };
    });
  }

  /** Generates the anchor's seed and loads it (in the current transaction); stores the demo state. */
  async #seed(anchor: string, config: DemoConfig): Promise<DemoState> {
    const started = performance.now();
    await loadSeed(this.executor, generate(anchor));
    const seedMs = Math.round(performance.now() - started);
    const m = EN_DEMO_META;
    // prettier-ignore
    await insertInto(m)
      .set(m.ID,           1)
      .set(m.ANCHOR,       anchor)
      .set(m.SEED_VERSION, SEED_VERSION)
      .set(m.SEED_MS,      seedMs)
      .set(m.CONFIG,       json(config))
      .onConflict(m.ID)
      .doUpdate((row, excluded) => row
        .set(m.ANCHOR,       excluded(m.ANCHOR))
        .set(m.SEED_VERSION, excluded(m.SEED_VERSION))
        .set(m.SEED_MS,      excluded(m.SEED_MS))
        .set(m.CONFIG,       excluded(m.CONFIG)))
      .execute(this.executor);
    return { anchor, seedVersion: SEED_VERSION, seedMs, config };
  }
}

/** A value written to a `jsonb` column: its text, cast (bound as text, so every driver sends it alike). */
function json(value: unknown) {
  return sql<unknown>`${JSON.stringify(value)}::jsonb`;
}

/** The API over SQL (the core's neutral server + this backend). */
export function createPersistenceApi(options: PersistenceBackendOptions & ServerOptions): PetshopApi & { backend: PersistenceBackend } {
  const backend = new PersistenceBackend(options);
  return { ...createApi(backend, options), backend };
}
