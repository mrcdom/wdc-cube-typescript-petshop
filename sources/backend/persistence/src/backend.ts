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
 * visits (`PetshopRepo.analytics`: Elasticsearch; SQL otherwise, `SqlAnalytics`). The writes keep it in step: the
 * repositories report the keys they touch (`WrittenKeys`, one per request), indexed after the commit. The index is
 * prepared at the start (created when missing, built when empty) and built again after a seed's load and a demo
 * restore.
 *
 * In the browser the index is built **in the background** (`searchInBackground`): the start does not wait for it, so the
 * first screen does not either. Until it is built, the repos read SQL (the same answers) and the writes' keys are held
 * (`HeldChanges`), indexed once the build is done; then the repos opened from that moment read the index. The build's
 * statements take turns with the requests, one at a time (`SqlDatabase.serve`), so a request waits for one statement,
 * not for the build. A restore builds it again the same way. `demo.search()` says where it stands.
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
  type SearchChanges,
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
import { HeldChanges } from './base/held_changes';
import { WrittenKeys } from './base/written_keys';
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
  /** The keys written during a background build. */
  readonly #held = new HeldChanges();
  /** A restore during a background build: build again from the start. */
  #restart = false;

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
    const search = this.#search;
    const written =
      search &&
      new WrittenKeys(this.transactions, async (changes) => {
        // during a background build, held for the end of it
        if (this.#searchStatus?.state === 'building' && this.#options.searchInBackground) this.#held.add(changes);
        else await search.changed(repo, changes);
      });
    const repo = this.#open(context, written, this.executor);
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
  #open(context: RepoContext, written: WrittenKeys | undefined, executor: SqlExecutor): PetshopRepo {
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
    // built in the background: SQL answers until the index is ready
    const searching = this.#search && (!this.#options.searchInBackground || this.#searchStatus?.state === 'ready');
    const readers = searching ? this.#search!.open(repo) : undefined;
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
        if (!this.#options.searchInBackground) this.#searched(await this.#search.rebuild(this.#system()), 0);
        else if (this.#searchStatus?.state === 'building') this.#restart = true;
        else this.#buildInBackground(true);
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
   * (`searchInBackground`), not waited for.
   */
  async #start(): Promise<DemoState> {
    const { state, seeded } = await this.#boot();
    const search = this.#search;
    if (search && this.#options.searchInBackground) {
      this.#buildInBackground(seeded);
    } else if (search) {
      this.#searchStatus = { engine: search.engine, facts: search.facts, state: 'building', indexes: [], ms: 0 };
      const started = performance.now();
      const indexes = await (seeded ? search.rebuild(this.#system()) : search.ready(this.#system()));
      this.#searched(indexes, started);
    }
    return state;
  }

  /** The search side is ready, its last build `indexes` (begun at `started`, or 0: not timed). */
  #searched(indexes: readonly IndexBuilt[], started: number): void {
    const search = this.#search!;
    const ms = started > 0 ? Math.round(performance.now() - started) : indexes.reduce((sum, built) => sum + built.ms, 0);
    this.#searchStatus = { engine: search.engine, facts: search.facts, state: 'ready', indexes, ms };
    this.#options.onSearchBuilt?.(this.#searchStatus);
  }

  /**
   * Builds the search side in the background (`full`: every index, else the empty ones), then indexes the writes held
   * meanwhile; the repos read it from then on. Started again from the beginning by a restore during it.
   */
  #buildInBackground(full: boolean): void {
    const search = this.#search!;
    const repo = this.#background();
    this.#searchStatus = { engine: search.engine, facts: search.facts, state: 'building', indexes: [], ms: 0 };
    const run = async (): Promise<SearchStatus> => {
      const started = performance.now();
      try {
        let indexes = await (full ? search.rebuild(repo) : search.ready(repo));
        for (;;) {
          if (this.#restart) {
            this.#restart = false;
            // the restore's data replaces what was held
            this.#held.take();
            indexes = await search.rebuild(repo);
          } else if (this.#held.size > 0) {
            await search.changed(repo, this.#held.take() as SearchChanges);
          } else {
            break;
          }
        }
        // nothing awaited since the last check: no write is left held
        this.#searched(indexes, started);
      } catch (caught) {
        console.error('[pet shop] the search index was not built; the lists answer over SQL.', caught);
        this.#searchStatus = { engine: search.engine, facts: search.facts, state: 'failed', indexes: [], ms: Math.round(performance.now() - started) };
        this.#options.onSearchBuilt?.(this.#searchStatus);
      }
      return this.#searchStatus!;
    };
    const building: Promise<SearchStatus> = run().finally(() => {
      if (this.#building === building) this.#building = undefined;
    });
    this.#building = building;
  }

  /** The repo of the backend's own work (the index's builds): no user, the default language. */
  #system(): PetshopRepo {
    return this.open(this.#systemContext());
  }

  /**
   * The repo of a background build: each statement takes its turn with the requests (`SqlDatabase.serve`: on one
   * PGlite session, outside any request's transaction), and its reads report nothing.
   */
  #background(): PetshopRepo {
    const database = this.#database;
    const executor = DataGuard.wrap({ query: (sql, params) => database.serve(() => database.executor.query(sql, params)) });
    return this.#open(this.#systemContext(), undefined, executor);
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
