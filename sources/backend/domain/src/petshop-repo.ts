/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * What the services receive (`ctx.repo`): the repositories in the request's context, the transactions and the
 * files. And what a backend hands to the router (`PetshopBackend`): the repo per context, the turn to serve and the
 * demo controls.
 */
import type { TransactionService } from 'wdc-persistence-domain';
import type { Locale } from './locale';
import type { RepoContext } from './context';
import type { SearchStatus } from './search_backend';
import type { BreedRepository } from './breed/breed_repository';
import type { CategoryRepository } from './category/category_repository';
import type { CustomerRepository } from './customer/customer_repository';
import type { CustomerListRepository } from './customer/customer_list_repository';
import type { FileRecordRepository } from './file_record/file_record_repository';
import type { MedicalNoteRepository } from './medical_note/medical_note_repository';
import type { PetRepository } from './pet/pet_repository';
import type { PetListRepository } from './pet/pet_list_repository';
import type { ProductRepository } from './product/product_repository';
import type { ProductListRepository } from './product/product_list_repository';
import type { SpeciesRepository } from './species/species_repository';
import type { UnitRepository } from './unit/unit_repository';
import type { VaccineRepository } from './vaccine/vaccine_repository';
import type { PasswordRepository } from './password/password_repository';
import type { UserRepository } from './user/user_repository';
import type { CampaignRepository } from './campaign/campaign_repository';
import type { ServiceRepository } from './service/service_repository';
import type { VisitRepository } from './visit/visit_repository';
import type { SupplierRepository } from './supplier/supplier_repository';
import type { PurchaseOrderRepository } from './purchase_order/purchase_order_repository';
import type { StockLevelRepository } from './stock_level/stock_level_repository';
import type { StockMovementRepository } from './stock_movement/stock_movement_repository';
import type { SaleRepository } from './sale/sale_repository';
import type { CashRegisterRepository } from './cash_register/cash_register_repository';
import type { CollectionName } from './schema';
import type { PetshopAnalytics } from './analytics/petshop_analytics';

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

/**
 * The repositories of a request (the repo): every collection is a framework interface over the domain beans
 * (plan-repositories, phases 1 and 2).
 */
export interface PetshopRepo {
  readonly context: RepoContext;
  readonly transactions: TransactionService;
  readonly files: FileStore;

  readonly units: UnitRepository;
  readonly species: SpeciesRepository;
  readonly breeds: BreedRepository;
  readonly customers: CustomerRepository;
  /**
   * The customers as the list reads them (the list, its panel, the customer picker): the search index when the backend
   * has a search side, the SQL repository (`customers`) otherwise; the same criteria and answers.
   */
  readonly customerList: CustomerListRepository;
  readonly pets: PetRepository;
  /**
   * The pets as the list reads them (the list, its panel): the search index when the backend has a search side, the
   * SQL repository (`pets`) otherwise; the same criteria and answers.
   */
  readonly petList: PetListRepository;
  readonly vaccines: VaccineRepository;
  readonly medicalNotes: MedicalNoteRepository;
  readonly fileRecords: FileRecordRepository;
  readonly users: UserRepository;
  readonly passwords: PasswordRepository;
  readonly campaigns: CampaignRepository;
  readonly services: ServiceRepository;
  readonly visits: VisitRepository;
  readonly suppliers: SupplierRepository;
  readonly purchaseOrders: PurchaseOrderRepository;
  readonly categories: CategoryRepository;
  readonly products: ProductRepository;
  /**
   * The products as the list reads them (the list, the point of sale): the search index when the backend has a search
   * side, the SQL repository (`products`) otherwise; the same criteria and answers.
   */
  readonly productList: ProductListRepository;
  readonly stock: StockLevelRepository;
  readonly stockMovements: StockMovementRepository;
  readonly sales: SaleRepository;
  readonly cashRegisters: CashRegisterRepository;
  /**
   * The aggregates of the dashboard and the reports, and the sale export: the search index when the backend's search
   * side holds the sales and the visits (Elasticsearch), SQL otherwise; the same criteria and answers.
   */
  readonly analytics: PetshopAnalytics;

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
  /** Where the search side stands; `undefined` without one (everything over SQL). */
  search(): SearchStatus | undefined;
}

/** A backend: what the neutral router needs. */
export interface PetshopBackend {
  /** Prepares the database (generates or loads it the first time). */
  ready(): Promise<void>;
  /**
   * Serves a request. On one PGlite session (the browser), inside `exclusive()` (one request at a time: the
   * transaction service has a single flow); on a server, directly.
   */
  serve<T>(work: () => Promise<T>): Promise<T>;
  /** The repo in a request's context. */
  open(context: RepoContext): PetshopRepo;
  readonly demo: DemoControl;
  /** Stops the backend's own work in the background (the search side's retries and sweeps), when the host stops. */
  close?(): void;
}
