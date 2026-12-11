/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * What the services receive (`ctx.repo`): the repositories in the request's context, the transactions and the
 * files. And what a backend hands to the router (`PetshopBackend`): the repo per context, the turn to serve and the
 * demo controls.
 */
import type {
  Campaign as CampaignRecord,
  CashRegister as CashRegisterRecord,
  Category as CategoryRecord,
  Product as ProductRecord,
  PurchaseOrder as PurchaseOrderRecord,
  Sale as SaleRecord,
  Service as ServiceRecord,
  StockLevel as StockLevelRecord,
  StockMovement as StockMovementRecord,
  Supplier as SupplierRecord,
  User as UserRecord,
  Visit as VisitRecord,
} from 'petshop-shared-api';
import type { TransactionService } from 'wdc-framework-domain';
import type { Locale } from './locale';
import type { RepoContext } from './context';
import type { PetshopRepository, SequencedRepository } from './repositories';
import type { BreedRepository } from './breed/breed_repository';
import type { CustomerRepository } from './customer/customer_repository';
import type { FileRecordRepository } from './file_record/file_record_repository';
import type { MedicalNoteRepository } from './medical_note/medical_note_repository';
import type { PetRepository } from './pet/pet_repository';
import type { SpeciesRepository } from './species/species_repository';
import type { UnitRepository } from './unit/unit_repository';
import type { VaccineRepository } from './vaccine/vaccine_repository';
import type { CampaignCriteria } from './campaign/campaign_criteria';
import type { CashRegisterCriteria } from './cash_register/cash_register_criteria';
import type { CategoryCriteria } from './category/category_criteria';
import type { PasswordCriteria } from './password/password_criteria';
import type { PasswordRecord } from './password/password_record';
import type { ProductCriteria } from './product/product_criteria';
import type { PurchaseOrderCriteria } from './purchase_order/purchase_order_criteria';
import type { SaleCriteria } from './sale/sale_criteria';
import type { ServiceCriteria } from './service/service_criteria';
import type { StockLevelCriteria } from './stock_level/stock_level_criteria';
import type { StockLevelKey } from './stock_level/stock_level_key';
import type { StockMovementCriteria } from './stock_movement/stock_movement_criteria';
import type { SupplierCriteria } from './supplier/supplier_criteria';
import type { UserCriteria } from './user/user_criteria';
import type { VisitCriteria } from './visit/visit_criteria';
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

/**
 * The repositories of a request (the repo). The converted subjects (plan-repositories, phase 1: customers and pets,
 * with units, species, breeds, vaccines, medical notes and files) are the framework interfaces over the domain beans;
 * the others are still the generic repository over the API types.
 */
export interface PetshopRepo {
  readonly context: RepoContext;
  readonly transactions: TransactionService;
  readonly files: FileStore;

  readonly units: UnitRepository;
  readonly species: SpeciesRepository;
  readonly breeds: BreedRepository;
  readonly customers: CustomerRepository;
  readonly pets: PetRepository;
  readonly vaccines: VaccineRepository;
  readonly medicalNotes: MedicalNoteRepository;
  readonly fileRecords: FileRecordRepository;

  // TEMPORARY: subject not converted yet (the generic repository over the API types; phase 2 converts each one)
  readonly users: SequencedRepository<UserRecord, UserCriteria>;
  readonly passwords: PetshopRepository<PasswordRecord, PasswordCriteria, number>;
  readonly services: SequencedRepository<ServiceRecord, ServiceCriteria>;
  readonly visits: SequencedRepository<VisitRecord, VisitCriteria>;
  readonly categories: SequencedRepository<CategoryRecord, CategoryCriteria>;
  readonly suppliers: SequencedRepository<SupplierRecord, SupplierCriteria>;
  readonly products: SequencedRepository<ProductRecord, ProductCriteria>;
  readonly stock: PetshopRepository<StockLevelRecord, StockLevelCriteria, StockLevelKey>;
  readonly stockMovements: SequencedRepository<StockMovementRecord, StockMovementCriteria>;
  readonly purchaseOrders: SequencedRepository<PurchaseOrderRecord, PurchaseOrderCriteria>;
  readonly sales: SequencedRepository<SaleRecord, SaleCriteria>;
  readonly cashRegisters: SequencedRepository<CashRegisterRecord, CashRegisterCriteria>;
  readonly campaigns: SequencedRepository<CampaignRecord, CampaignCriteria>;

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
