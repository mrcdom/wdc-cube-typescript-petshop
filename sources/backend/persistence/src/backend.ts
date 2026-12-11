/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The SQL backend: the repositories over the current transaction's connection (`TransactionAwareConnectionProvider`,
 * with the `DataGuard` in front), the transactions of `TransactionServiceImpl` (wdc-framework-persistence) and the
 * demo controls. At startup (`ready`), it applies the migrations and, with an empty database (or a seed of another
 * version), loads the core's seed. Restoring the demo empties the tables and reloads the seed with today's anchor, in
 * one transaction.
 *
 * Requests do not need to take turns (`serve` serves directly): each one has its own transaction, in its own
 * asynchronous flow.
 */
import {
  DEFAULT_CONFIG,
  type CollectionName,
  type RepoContext,
  type DemoConfig,
  type DemoState,
  type FileStore,
  type PetshopBackend,
  type PetshopRepo,
  type StoredBlob,
} from 'petshop-backend-domain';
import { generate, SEED_VERSION } from 'petshop-backend-seed';
import { createApi, type PetshopApi, type ServerOptions } from 'petshop-backend-resources';
import { TransactionAwareConnectionProvider, TransactionServiceImpl, type ConnectionPoolSource } from 'wdc-framework-persistence';
import { DataGuard, type SqlExecutor } from 'wdc-framework-sql';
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
import { serialExecutor } from './serial-executor';
import { loadSeed } from './load-seed';
import { LOAD_ORDER } from './tables';

/** Options of the SQL backend. */
export interface PersistenceBackendOptions {
  /** The connections (a `PgConnectionPool` over a `pg.Pool`; in the tests, a pool over PGlite). */
  pool: ConnectionPoolSource;
  /** Today's date (`YYYY-MM-DD`) for the seed anchor; default: the local clock. */
  today?: () => string;
  /** Initial demo configuration (the one stored in the database wins). */
  config?: Partial<DemoConfig>;
}

const localToday = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};

/** The SQL backend. */
export class PersistenceBackend implements PetshopBackend {
  readonly transactions: TransactionServiceImpl;
  readonly connections: TransactionAwareConnectionProvider;
  /**
   * The repositories' executor: the current transaction's connection (or one from the pool, outside it), guarded,
   * with each connection's queries queued (`serial-executor.ts`).
   */
  readonly executor: SqlExecutor;
  readonly #options: PersistenceBackendOptions;
  #state: Promise<DemoState> | undefined;

  constructor(options: PersistenceBackendOptions) {
    this.#options = options;
    this.transactions = new TransactionServiceImpl(options.pool);
    this.connections = new TransactionAwareConnectionProvider(options.pool);
    this.executor = DataGuard.wrap(serialExecutor(this.connections));
  }

  #today(): string {
    return this.#options.today?.() ?? localToday();
  }

  // :: PetshopBackend

  async ready(): Promise<void> {
    await this.#ready();
  }

  #ready(): Promise<DemoState> {
    this.#state ??= this.#boot().catch((caught: unknown) => {
      this.#state = undefined;
      throw caught;
    });
    return this.#state;
  }

  async serve<T>(work: () => Promise<T>): Promise<T> {
    await this.#ready();
    return work();
  }

  open(context: RepoContext): PetshopRepo {
    const executor = this.executor;
    return {
      context,
      transactions: this.transactions,
      files: this.files,
      units: new UnitRepositoryImpl(executor, context),
      species: new SpeciesRepositoryImpl(executor, context),
      breeds: new BreedRepositoryImpl(executor, context),
      customers: new CustomerRepositoryImpl(executor, context),
      pets: new PetRepositoryImpl(executor, context),
      vaccines: new VaccineRepositoryImpl(executor, context),
      medicalNotes: new MedicalNoteRepositoryImpl(executor, context),
      fileRecords: new FileRecordRepositoryImpl(executor, context),
      users: new UserRepositoryImpl(executor, context),
      passwords: new PasswordRepositoryImpl(executor, context),
      campaigns: new CampaignRepositoryImpl(executor, context),
      services: new ServiceRepositoryImpl(executor, context),
      visits: new VisitRepositoryImpl(executor, context),
      suppliers: new SupplierRepositoryImpl(executor, context),
      purchaseOrders: new PurchaseOrderRepositoryImpl(executor, context),
      categories: new CategoryRepositoryImpl(executor, context),
      products: new ProductRepositoryImpl(executor, context),
      stock: new StockLevelRepositoryImpl(executor, context),
      stockMovements: new StockMovementRepositoryImpl(executor, context),
      sales: new SaleRepositoryImpl(executor, context),
      cashRegisters: new CashRegisterRepositoryImpl(executor, context),
      withLocale: (other) => this.open({ ...context, locale: other }),
    };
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
  };

  // :: Startup and loading

  /** Migrates and, if needed, loads the seed (in one transaction, under the schema lock). */
  #boot(): Promise<DemoState> {
    return this.transactions.required(async () => {
      await migrate(this.executor);
      const { rows } = await this.executor.query(
        `SELECT to_char(anchor, 'YYYY-MM-DD') AS anchor, seed_version, seed_ms, config FROM demo_meta WHERE id = 1`,
        [],
      );
      const meta = rows[0];
      if (meta && Number(meta['seed_version']) === SEED_VERSION) {
        const config = typeof meta['config'] === 'string' ? JSON.parse(meta['config']) : meta['config'];
        return { anchor: String(meta['anchor']), seedVersion: SEED_VERSION, seedMs: Number(meta['seed_ms']), config: config as DemoConfig };
      }
      // empty database, or a seed of another version: fresh load (the stored configuration applies)
      const stored = meta ? ((typeof meta['config'] === 'string' ? JSON.parse(meta['config']) : meta['config']) as DemoConfig) : undefined;
      return this.#seed(this.#today(), { ...DEFAULT_CONFIG, ...this.#options.config, ...stored });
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
