/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The repo of a request's context over SQL (`PersistenceBackend.open`): each subject's repository over the executor,
 * the writes reported to the outbox. The lists of products, customers and pets, and the aggregates, read the index
 * while the search side is ready (guarded: a read that finds it out of reach marks it down), SQL otherwise — and SQL
 * once the repo's own commit outran its wait for the drain (`Lagging`).
 */
import type {
  CustomerListRepository,
  FileStore,
  PetListRepository,
  PetshopAnalytics,
  PetshopRepo,
  ProductListRepository,
  RepoContext,
  SearchReaders,
} from 'petshop-backend-domain';
import type { TransactionService } from 'wdc-persistence-domain';
import type { SqlExecutor } from 'wdc-persistence-sql';
import { SqlAnalytics } from '../analytics/sql_analytics';
import { offlineGuard } from '../base/offline_guard';
import type { SearchOutbox } from '../base/search_outbox';
import { BreedRepositoryImpl } from '../breed/breed_repository_impl';
import { CampaignRepositoryImpl } from '../campaign/campaign_repository_impl';
import { CashRegisterRepositoryImpl } from '../cash_register/cash_register_repository_impl';
import { CategoryRepositoryImpl } from '../category/category_repository_impl';
import { CustomerRepositoryImpl } from '../customer/customer_repository_impl';
import { FileRecordRepositoryImpl } from '../file_record/file_record_repository_impl';
import { MedicalNoteRepositoryImpl } from '../medical_note/medical_note_repository_impl';
import { PetRepositoryImpl } from '../pet/pet_repository_impl';
import { ProductRepositoryImpl } from '../product/product_repository_impl';
import { PurchaseOrderRepositoryImpl } from '../purchase_order/purchase_order_repository_impl';
import { SaleRepositoryImpl } from '../sale/sale_repository_impl';
import type { Lagging } from '../search_side/drain_scope';
import { ServiceRepositoryImpl } from '../service/service_repository_impl';
import { SpeciesRepositoryImpl } from '../species/species_repository_impl';
import { StockLevelRepositoryImpl } from '../stock_level/stock_level_repository_impl';
import { StockMovementRepositoryImpl } from '../stock_movement/stock_movement_repository_impl';
import { SupplierRepositoryImpl } from '../supplier/supplier_repository_impl';
import { UnitRepositoryImpl } from '../unit/unit_repository_impl';
import { PasswordRepositoryImpl } from '../user/password_repository_impl';
import { UserRepositoryImpl } from '../user/user_repository_impl';
import { VaccineRepositoryImpl } from '../vaccine/vaccine_repository_impl';
import { VisitRepositoryImpl } from '../visit/visit_repository_impl';

/** What a repo takes from the backend. */
export interface RepoSources {
  readonly transactions: TransactionService;
  readonly files: FileStore;
  /** The search side's readers over `repo` while its index is ready; `undefined`: SQL answers. */
  searchReaders(repo: PetshopRepo): SearchReaders | undefined;
  /** A read found the index out of reach: the side is down, the next repos read SQL. */
  searchDown(caught: unknown): void;
}

/**
 * The repo of a context over `executor`, its writes reported to `written` (shared by the languages of one request);
 * its lists read SQL once its own commit outran the wait for the drain (`writer`).
 */
export function openRepo(sources: RepoSources, context: RepoContext, written: SearchOutbox | undefined, executor: SqlExecutor, writer?: Lagging): PetshopRepo {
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
    transactions: sources.transactions,
    files: sources.files,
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
    withLocale: (other) => openRepo(sources, { ...context, locale: other }, written, executor, writer),
  };
  // SQL answers until the index is ready (built in the background, or again after a build that failed)
  const readers = sources.searchReaders(repo);
  // a read that finds the index out of reach marks the side down: the next repos read SQL
  const guard = <T extends object>(reader: T): T => offlineGuard(reader, (caught) => sources.searchDown(caught));
  if (readers) [productList, customerList, petList] = [guard(readers.productList), guard(readers.customerList), guard(readers.petList)];
  // the facts' aggregates: the index when the search side holds them (Elasticsearch), SQL otherwise
  analytics = readers?.analytics ? guard(readers.analytics) : new SqlAnalytics(repo);
  return repo;
}
