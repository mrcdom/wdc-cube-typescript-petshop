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
 * rows due are indexed and deleted (`#drain`), waited for by the request, so the next screen reads its own write. A
 * failure to index leaves them: their attempts are counted, their next one put off (a backoff, `searchRetry`), and a
 * retry is scheduled; the start drains every row left (another process's, or before a restart). Drains run one at a
 * time.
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
} from 'petshop-backend-domain';
import { generate, SEED_VERSION } from 'petshop-backend-seed';
import { createApi, type PetshopApi, type ServerOptions } from 'petshop-backend-business';
import type { TransactionService } from 'wdc-persistence-domain';
import { DataGuard, type SqlExecutor } from 'wdc-persistence-sql';
import { BreedRepositoryImpl } from './breed/breed_repository_impl';
import { CampaignRepositoryImpl } from './campaign/campaign_repository_impl';
import { CategoryRepositoryImpl } from './category/category_repository_impl';
import { CashRegisterRepositoryImpl } from './cash_register/cash_register_repository_impl';
import { CustomerRepositoryImpl } from './customer/customer_repository_impl';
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
}

/** How many outbox rows one `changed` indexes. */
const OUTBOX_STEP = 5_000;

/** Waits `ms` without holding a Node process up. */
function pause(ms: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms) as { unref?: () => void };
    timer.unref?.();
  });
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
    const outboxOf = this.#search && new SearchOutbox(this.transactions, () => this.#committed(repo));
    const repo = this.#open(context, outboxOf, this.executor);
    return repo;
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

  /** The repo of a context over `executor`, its writes reported to `written` (shared by the languages of one request). */
  #open(context: RepoContext, written: SearchOutbox | undefined, executor: SqlExecutor): PetshopRepo {
    const products = new ProductRepositoryImpl(executor, context, written);
    const customers = new CustomerRepositoryImpl(executor, context, written);
    const pets = new PetRepositoryImpl(executor, context, written);
    let productList: ProductListRepository = products;
    let customerList: CustomerListRepository = customers;
    let petList: PetListRepository = pets;
    let analytics: PetshopAnalytics | undefined;
    const repo: PetshopRepo = {
      context,
      transactions: this.transactions,
      files: this.files,
      units: new UnitRepositoryImpl(executor, context, written),
      species: new SpeciesRepositoryImpl(executor, context, written),
      breeds: new BreedRepositoryImpl(executor, context, written),
      customers,
      get customerList() {
        return customerList;
      },
      pets,
      get petList() {
        return petList;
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
        return productList;
      },
      stock: new StockLevelRepositoryImpl(executor, context, written),
      stockMovements: new StockMovementRepositoryImpl(executor, context, written),
      sales: new SaleRepositoryImpl(executor, context, written),
      cashRegisters: new CashRegisterRepositoryImpl(executor, context, written),
      get analytics() {
        // set right after the repo is built
        return analytics!;
      },
      withLocale: (other) => this.#open({ ...context, locale: other }, written, executor),
    };
    // SQL answers until the index is ready (built in the background, or again after a build that failed)
    const readers = this.#search && this.#searchStatus?.state === 'ready' ? this.#search.open(repo) : undefined;
    if (readers) ({ productList, customerList, petList } = readers);
    // the facts' aggregates: the index when the search side holds them (Elasticsearch), SQL otherwise
    analytics = readers?.analytics ?? new SqlAnalytics(repo);
    return repo;
  }

  /** File contents: `file_contents` (`bytea`). */
  readonly files: FileStore = {
    put: async (blob: StoredBlob): Promise<void> => {
      await this.executor.query(
        `INSERT INTO file_contents (id, type, data) VALUES ($1, $2, $3) ON CONFLICT (id) DO UPDATE SET type = excluded.type, data = excluded.data`,
        [blob.id, blob.type, new Uint8Array(blob.data)],
      );
    },
    get: async (id: number): Promise<StoredBlob | undefined> => {
      const { rows } = await this.executor.query(`SELECT type, data FROM file_contents WHERE id = $1`, [id]);
      const row = rows[0];
      if (!row) return undefined;
      const bytes = row['data'] as Uint8Array;
      return { id, type: String(row['type']), data: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer };
    },
  };

  readonly demo = {
    state: (): Promise<DemoState> => this.#ready(),
    setConfig: async (config: DemoConfig): Promise<void> => {
      const state = await this.#ready();
      await this.transactions.required(() => this.executor.query(`UPDATE demo_meta SET config = $1::jsonb WHERE id = 1`, [JSON.stringify(config)]));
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
        await this.#drain(repo, this.executor, true);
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
            await this.#drain(repo, executor, true);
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

  /**
   * After a commit that reported keys (`SearchOutbox`): drains the outbox, waited for by the request — but not while the
   * index is being built (the build drains it at its end), nor, on one session (the browser), while a drain that takes
   * turns with the requests runs (it would wait for this request): then once more after it.
   */
  async #committed(repo: PetshopRepo): Promise<void> {
    if (this.#searchStatus?.state !== 'ready' || (this.#options.searchInBackground && this.#draining)) {
      this.#again = true;
      return;
    }
    await this.#queueDrain(repo, this.executor, false);
  }

  /** Drains the outbox after the drain running, if any (one at a time); then once more if a commit asked meanwhile. */
  #queueDrain(repo: PetshopRepo, executor: SqlExecutor, all: boolean): Promise<void> {
    const run = (this.#draining ?? Promise.resolve()).then(() => this.#drain(repo, executor, all));
    const tracked = run
      .catch(() => undefined)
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

  /** A drain of every row left, with the backend's own repo (a retry, or one more after a drain): not waited for. */
  #drainInBackground(): void {
    if (this.#searchStatus?.state !== 'ready') return;
    const { repo, executor } = this.#background();
    this.#queueDrain(repo, executor, true).catch((caught: unknown) => console.warn('[pet shop] the search outbox was not drained.', caught));
  }

  /**
   * Indexes the outbox's rows due (every row with `all`) through `repo`, a step at a time, and deletes them. A failure
   * to index leaves them: their attempts counted, their next one put off by the backoff, and a retry scheduled.
   */
  async #drain(repo: PetshopRepo, executor: SqlExecutor, all: boolean): Promise<void> {
    const search = this.#search!;
    for (;;) {
      const rows = await outbox.due(executor, OUTBOX_STEP, all);
      if (rows.length === 0) return;
      const ids = rows.map((row) => row.id);
      try {
        await search.changed(repo, new OutboxChanges(rows));
      } catch (caught) {
        const attempt = Math.max(...rows.map((row) => row.attempts)) + 1;
        const delay = this.#backoff(attempt);
        await outbox.failed(executor, ids, delay, caught instanceof Error ? caught.message : String(caught));
        console.warn(`[pet shop] ${rows.length} key(s) of the search outbox not indexed (attempt ${attempt}); again in ${delay} ms.`, caught);
        this.#retryIn(delay);
        return;
      }
      await outbox.done(executor, ids);
      if (rows.length < OUTBOX_STEP) return;
    }
  }

  /** Schedules a drain of the outbox in `delay` ms (unless one comes sooner). */
  #retryIn(delay: number): void {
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

  #systemContext(): RepoContext {
    return { locale: 'en-US', today: () => this.#today(), now: () => `${this.#today()}T00:00`, user: null };
  }

  /** Migrates and, if needed, loads the seed (in one transaction, under the schema lock); whether it loaded it now. */
  #boot(): Promise<{ state: DemoState; seeded: boolean }> {
    return this.transactions.required(async () => {
      await migrate(this.executor);
      const { rows } = await this.executor.query(
        `SELECT to_char(anchor, 'YYYY-MM-DD') AS anchor, seed_version, seed_ms, config FROM demo_meta WHERE id = 1`,
        [],
      );
      const meta = rows[0];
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
    await this.executor.query(
      `INSERT INTO demo_meta (id, anchor, seed_version, seed_ms, config) VALUES (1, $1, $2, $3, $4::jsonb)
       ON CONFLICT (id) DO UPDATE SET anchor = excluded.anchor, seed_version = excluded.seed_version, seed_ms = excluded.seed_ms, config = excluded.config`,
      [anchor, SEED_VERSION, seedMs, JSON.stringify(config)],
    );
    return { anchor, seedVersion: SEED_VERSION, seedMs, config };
  }
}

/** The API over SQL (the core's neutral server + this backend). */
export function createPersistenceApi(options: PersistenceBackendOptions & ServerOptions): PetshopApi & { backend: PersistenceBackend } {
  const backend = new PersistenceBackend(options);
  return { ...createApi(backend, options), backend };
}
