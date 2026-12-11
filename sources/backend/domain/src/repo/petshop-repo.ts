/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * What the services receive (`ctx.repo`): the repositories in the request's context, the transactions and the
 * files. And what a backend hands to the router (`PetshopBackend`): the repo per context, the turn to serve and the
 * demo controls.
 */
import type { TransactionService } from 'wdc-framework-domain';
import type { Locale } from '../locale';
import type { RepoContext } from './context';
import type {
  BreedRepository,
  CampaignRepository,
  CashRegisterRepository,
  CategoryRepository,
  CustomerRepository,
  FileRecordRepository,
  MedicalNoteRepository,
  PasswordRepository,
  PetRepository,
  ProductRepository,
  PurchaseOrderRepository,
  SaleRepository,
  ServiceRepository,
  SpeciesRepository,
  StockLevelRepository,
  StockMovementRepository,
  SupplierRepository,
  UnitRepository,
  UserRepository,
  VaccineRepository,
  VisitRepository,
} from './repositories';
import type { CollectionName } from './schema';

/** Content of an uploaded file. */
export interface StoredBlob {
  id: number;
  type: string;
  data: ArrayBuffer;
}

/** Where file contents live (photos, attachments, logos); the record goes to `fileRecords`. */
export interface FileStore {
  put(blob: StoredBlob): Promise<void>;
  get(id: number): Promise<StoredBlob | undefined>;
}

/** The repositories of a request (the repo). */
export interface PetshopRepo {
  readonly context: RepoContext;
  readonly transactions: TransactionService;
  readonly files: FileStore;

  readonly units: UnitRepository;
  readonly users: UserRepository;
  readonly passwords: PasswordRepository;
  readonly species: SpeciesRepository;
  readonly breeds: BreedRepository;
  readonly customers: CustomerRepository;
  readonly pets: PetRepository;
  readonly vaccines: VaccineRepository;
  readonly medicalNotes: MedicalNoteRepository;
  readonly services: ServiceRepository;
  readonly visits: VisitRepository;
  readonly categories: CategoryRepository;
  readonly suppliers: SupplierRepository;
  readonly products: ProductRepository;
  readonly stock: StockLevelRepository;
  readonly stockMovements: StockMovementRepository;
  readonly purchaseOrders: PurchaseOrderRepository;
  readonly sales: SaleRepository;
  readonly cashRegisters: CashRegisterRepository;
  readonly campaigns: CampaignRepository;
  readonly fileRecords: FileRecordRepository;

  /** The same repo seen in another language (content generated in a fixed language, like the product drawing). */
  withLocale(locale: Locale): PetshopRepo;
}

/** Demo configuration (persisted by the backend). */
export interface DemoConfig {
  /** Minimum latency, in ms. */
  latencyMin: number;
  /** Maximum latency, in ms. */
  latencyMax: number;
  /** Simulated failure rate (0 to 1). */
  failRate: number;
}

/** Default demo configuration: 150 to 600 ms, no failures. */
export const DEFAULT_CONFIG: DemoConfig = { latencyMin: 150, latencyMax: 600, failRate: 0 };

/** State of the demo database. */
export interface DemoState {
  /** The seed's anchor date. */
  anchor: string;
  seedVersion: number;
  /** Duration of the last generation (ms). */
  seedMs: number;
  config: DemoConfig;
}

/** The demo controls (`/_demo`). */
export interface DemoControl {
  state(): Promise<DemoState>;
  setConfig(config: DemoConfig): Promise<void>;
  /** Restores the database: erases the changes and the files and generates again with today's anchor. */
  restore(): Promise<DemoState>;
  /** Records per collection. */
  counts(): Promise<Record<CollectionName, number>>;
  /** Size of what was written beyond the seed. */
  storage(): Promise<{ changes: number; blobBytes: number }>;
}

/** A backend: what the neutral router needs. */
export interface PetshopBackend {
  /** Prepares the database (generates or loads it the first time). */
  ready(): Promise<void>;
  /**
   * Serves a request. In memory, inside `exclusive()` (one request at a time: the transaction service has a single
   * flow); on a server, directly.
   */
  serve<T>(work: () => Promise<T>): Promise<T>;
  /** The repo in a request's context. */
  open(context: RepoContext): PetshopRepo;
  readonly demo: DemoControl;
}
