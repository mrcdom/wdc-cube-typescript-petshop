/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The in-memory backend: the tables under the `MemoryTransactionService`, loaded from the seed plus the journal; each
 * commit goes to the journal (`onCommit`) before the transaction ends, so the response only goes out with the change
 * stored (an F5 right after already sees it). Requests are served one at a time (`exclusive`): the transaction
 * service has a single flow.
 */
import {
  CHILD_LISTS,
  childRowsOf,
  COLLECTION_NAMES,
  DEFAULT_CONFIG,
  type CollectionName,
  type RepoContext,
  type DemoConfig,
  type DemoState,
  type Locale,
  type PetshopBackend,
  type PetshopRepo,
  type SeedData,
} from 'petshop-backend-domain';
import { generate, SEED_VERSION } from 'petshop-backend-seed';
import { createApi, type PetshopApi, type ServerOptions } from 'petshop-backend-resources';
import { MemoryTransactionService, type MemoryChange } from 'wdc-framework-memory';
import { MemoryJournal, type Change, type Journal, type JournalMeta } from './journal';
import { BreedRepositoryImpl } from './breed/breed_repository_impl';
import { CampaignRepositoryImpl } from './campaign/campaign_repository_impl';
import { CategoryRepositoryImpl } from './category/category_repository_impl';
import { CustomerRepositoryImpl } from './customer/customer_repository_impl';
import { FileRecordRepositoryImpl } from './file_record/file_record_repository_impl';
import { ServiceRepositoryImpl } from './service/service_repository_impl';
import { VisitRepositoryImpl } from './visit/visit_repository_impl';
import { MedicalNoteRepositoryImpl } from './medical_note/medical_note_repository_impl';
import { PetRepositoryImpl } from './pet/pet_repository_impl';
import { ProductRepositoryImpl } from './product/product_repository_impl';
import { MemoryRepository } from './repository';
import { SpeciesRepositoryImpl } from './species/species_repository_impl';
import { StockLevelRepositoryImpl } from './stock_level/stock_level_repository_impl';
import { StockMovementRepositoryImpl } from './stock_movement/stock_movement_repository_impl';
import { UnitRepositoryImpl } from './unit/unit_repository_impl';
import { VaccineRepositoryImpl } from './vaccine/vaccine_repository_impl';
import { PasswordRepositoryImpl } from './user/password_repository_impl';
import { UserRepositoryImpl } from './user/user_repository_impl';
import { SupplierRepositoryImpl } from './supplier/supplier_repository_impl';
import { PurchaseOrderRepositoryImpl } from './purchase_order/purchase_order_repository_impl';
import { buildQueries, buildSources, type Queries, type Sources } from './queries/build-queries';
import type { BridgedName } from './queries';
import { MemoryDb, type Tables } from './tables';

/** Options of the in-memory backend. */
export interface MemoryBackendOptions {
  /** Where the changes are kept (default: memory). */
  journal?: Journal;
  /** Today's date (`YYYY-MM-DD`) for the first anchor; default: the local clock. */
  today?: () => string;
  /** Initial configuration (the one stored in the journal wins). */
  config?: Partial<DemoConfig>;
}

const localToday = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};

/** The in-memory backend. */
export class MemoryBackend implements PetshopBackend {
  readonly journal: Journal;
  readonly transactions: MemoryTransactionService;
  /** The database: the collections' tables and the child tables. */
  readonly db: MemoryDb;
  /** The collections' tables. */
  readonly tables: Tables;
  /** TEMPORARY: the records with their lists, for the generic repositories of the subjects not converted yet. */
  readonly #sources: Sources;
  readonly #queries = new Map<Locale, Queries>();
  readonly #options: MemoryBackendOptions;
  #state: Promise<DemoState> | undefined;

  constructor(options: MemoryBackendOptions = {}) {
    this.#options = options;
    this.journal = options.journal ?? new MemoryJournal();
    this.transactions = new MemoryTransactionService({ onCommit: (changes) => this.journal.write(changes.map(toChange)) });
    this.db = new MemoryDb(this.transactions);
    this.tables = this.db.tables;
    this.#sources = buildSources(this.db);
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

  serve<T>(work: () => Promise<T>): Promise<T> {
    return this.transactions.exclusive(async () => {
      await this.#ready();
      return work();
    });
  }

  open(context: RepoContext): PetshopRepo {
    const { locale } = context;
    let queries = this.#queries.get(locale);
    if (!queries) this.#queries.set(locale, (queries = buildQueries(this.db, this.#sources, locale)));
    const repo = <N extends BridgedName>(name: N) => ({
      name,
      db: this.db,
      table: this.tables[name],
      source: this.#sources[name],
      query: queries[name],
      locale,
    });
    const journal = this.journal;
    return {
      context,
      transactions: this.transactions,
      files: { put: (blob) => journal.putBlob(blob), get: (id) => journal.getBlob(id) },
      units: new UnitRepositoryImpl(this.db, context),
      species: new SpeciesRepositoryImpl(this.db, context),
      breeds: new BreedRepositoryImpl(this.db, context),
      customers: new CustomerRepositoryImpl(this.db, context),
      pets: new PetRepositoryImpl(this.db, context),
      vaccines: new VaccineRepositoryImpl(this.db, context),
      medicalNotes: new MedicalNoteRepositoryImpl(this.db, context),
      fileRecords: new FileRecordRepositoryImpl(this.db, context),
      users: new UserRepositoryImpl(this.db, context),
      passwords: new PasswordRepositoryImpl(this.db, context),
      campaigns: new CampaignRepositoryImpl(this.db, context),
      services: new ServiceRepositoryImpl(this.db, context),
      visits: new VisitRepositoryImpl(this.db, context),
      suppliers: new SupplierRepositoryImpl(this.db, context),
      purchaseOrders: new PurchaseOrderRepositoryImpl(this.db, context),
      categories: new CategoryRepositoryImpl(this.db, context),
      products: new ProductRepositoryImpl(this.db, context),
      stock: new StockLevelRepositoryImpl(this.db, context),
      stockMovements: new StockMovementRepositoryImpl(this.db, context),
      // TEMPORARY: subject not converted yet (the generic repository, over the same tables)
      sales: new MemoryRepository(repo('sales')),
      cashRegisters: new MemoryRepository(repo('cash_registers')),
      withLocale: (other) => this.open({ ...context, locale: other }),
    };
  }

  readonly demo = {
    state: (): Promise<DemoState> => this.#ready(),
    setConfig: async (config: DemoConfig): Promise<void> => {
      const state = await this.#ready();
      state.config = config;
      await this.journal.writeMeta({ anchor: state.anchor, seedVersion: state.seedVersion, config });
    },
    restore: async (): Promise<DemoState> => {
      const { config } = await this.#ready();
      await this.journal.clear();
      const meta: JournalMeta = { anchor: this.#today(), seedVersion: SEED_VERSION, config };
      await this.journal.writeMeta(meta);
      const state = this.#load(meta, []);
      this.#state = Promise.resolve(state);
      return state;
    },
    counts: async (): Promise<Record<CollectionName, number>> => {
      await this.#ready();
      const counts = {} as Record<CollectionName, number>;
      for (const name of COLLECTION_NAMES) counts[name] = this.tables[name].size;
      return counts;
    },
    storage: (): Promise<{ changes: number; blobBytes: number }> => this.journal.size(),
  };

  // :: Loading

  async #boot(): Promise<DemoState> {
    const { meta: stored, changes } = await this.journal.load();
    let meta: JournalMeta;
    if (stored && stored.seedVersion === SEED_VERSION) {
      meta = stored;
    } else {
      // first load, or a generation of another version: the old journal does not apply to the new base
      if (stored) await this.journal.clear();
      meta = { anchor: this.#today(), seedVersion: SEED_VERSION, config: { ...DEFAULT_CONFIG, ...this.#options.config, ...stored?.config } };
      await this.journal.writeMeta(meta);
    }
    return this.#load(meta, stored?.seedVersion === SEED_VERSION ? changes : []);
  }

  /** Loads the anchor's seed into the tables and applies the journal's changes (outside a transaction). */
  #load(meta: JournalMeta, changes: readonly Change[]): DemoState {
    const started = performance.now();
    loadSeed(this.db, generate(meta.anchor));
    for (const change of changes) {
      this.db.table(change.collection)?.replay({
        table: change.collection,
        op: change.value === null ? 'delete' : 'update',
        key: change.key,
        ...(change.value !== null && { row: change.value as never }),
      });
    }
    return { anchor: meta.anchor, seedVersion: meta.seedVersion, seedMs: Math.round(performance.now() - started), config: meta.config };
  }
}

/** Loads the seed into the tables (replaces the content): each collection's rows, and its lists into the child tables. */
export function loadSeed(db: MemoryDb, seed: SeedData): void {
  for (const name of COLLECTION_NAMES) {
    const lists = CHILD_LISTS[name] ?? [];
    const records = seed[name] as unknown as Record<string, unknown>[];
    if (lists.length === 0) {
      db.tables[name].load(records as never[]);
      continue;
    }
    const drop = new Set(lists.flatMap((l) => [l.field, `${l.field}_pt`, `${l.field}_it`]));
    db.tables[name].load(records.map((record) => Object.fromEntries(Object.entries(record).filter(([field]) => !drop.has(field)))) as never[]);
    for (const list of lists) db.child(list.table).load(records.flatMap((record) => childRowsOf(list, record['id'], record)));
  }
}

/** A commit's change, as the journal keeps it (the last value per collection and key; `null` = deleted). */
function toChange(change: MemoryChange): Change {
  return { collection: change.table, key: change.key as Change['key'], value: change.op === 'delete' ? null : change.row };
}

/** The API over the in-memory data (the core's neutral server + this backend). */
export function createMemoryApi(options: MemoryBackendOptions & ServerOptions = {}): PetshopApi & { backend: MemoryBackend } {
  const backend = new MemoryBackend(options);
  return { ...createApi(backend, options), backend };
}
