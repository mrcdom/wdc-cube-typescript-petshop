/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The pet shop's search side over an executor of `wdc-persistence-elastic` (Elasticsearch, or Orama in memory): the
 * indexes' mappings (products, customers, pets), their readers and their indexers; with the facts (`facts`:
 * Elasticsearch, whose aggregates the dashboard and the reports read), the sales and the visits too. The index's writes go one after the
 * other (`#serial`): two transactions committed one after the other are indexed in that order, each reading SQL after
 * its commit.
 */
import type { Locale, PetshopRepo, SearchBackend, SearchChanges, SearchReaders } from 'petshop-backend-domain';
import type { DocQuery, EsExecutor } from 'wdc-persistence-elastic';
import type { CustomerDocument } from './customer/customer_document';
import { customerDocuments, CUSTOMERS_INDEX_SETTINGS } from './customer/customer_documents';
import { CustomerIndexer } from './customer/customer_indexer';
import { CustomerSearchRepository } from './customer/customer_search_repository';
import type { PetDocument } from './pet/pet_document';
import { petDocuments, PETS_INDEX_SETTINGS } from './pet/pet_documents';
import { petEntries } from './pet/pet_entries';
import { PetIndexer } from './pet/pet_indexer';
import { PetSearchRepository } from './pet/pet_search_repository';
import type { ProductDocument } from './product/product_document';
import { productDocuments, PRODUCTS_INDEX_SETTINGS } from './product/product_documents';
import { DOC_LANGUAGE, productEntries } from './product/product_entries';
import { ProductIndexer } from './product/product_indexer';
import { ProductSearchRepository } from './product/product_search_repository';
import { SearchAnalytics } from './analytics/search_analytics';
import type { SaleDocument } from './sale/sale_document';
import { saleDocuments, SALES_INDEX_SETTINGS } from './sale/sale_documents';
import { SaleIndexer } from './sale/sale_indexer';
import type { VisitDocument } from './visit/visit_document';
import { visitDocuments, VISITS_INDEX_SETTINGS } from './visit/visit_documents';
import { VisitIndexer } from './visit/visit_indexer';

/** Options of the search side. */
export interface PetshopSearchOptions {
  /**
   * Whether the index holds the sales and the visits, and answers the analytics (`PetshopRepo.analytics`) with its
   * aggregates: an engine that has them (Elasticsearch). Without: the analytics stay on SQL.
   */
  readonly facts?: boolean;
}

/** An index: its documents, its settings and its indexer. */
interface SearchIndex {
  readonly documents: DocQuery<object>;
  readonly settings: { readonly [key: string]: unknown };
  readonly indexer: { rebuild(repo: PetshopRepo): Promise<number>; reindex(repo: PetshopRepo, changes: SearchChanges): Promise<void> };
}

export class PetshopSearchBackend implements SearchBackend {
  /** The products' documents, every language (the writes and the index's mapping). */
  readonly products: DocQuery<ProductDocument>;
  /** The customers' documents (the writes, the reads and the index's mapping). */
  readonly customers: DocQuery<CustomerDocument>;
  /** The pets' documents, every language (the writes and the index's mapping). */
  readonly pets: DocQuery<PetDocument>;
  /** The sales' documents (with `facts`). */
  readonly sales: DocQuery<SaleDocument> | undefined;
  /** The visits' documents (with `facts`). */
  readonly visits: DocQuery<VisitDocument> | undefined;
  readonly #analytics: SearchAnalytics | undefined;
  readonly #productLists: Readonly<Record<Locale, ProductSearchRepository>>;
  readonly #petLists: Readonly<Record<Locale, PetSearchRepository>>;
  readonly #indexes: readonly SearchIndex[];
  #queue: Promise<unknown> = Promise.resolve();

  constructor(
    readonly executor: EsExecutor,
    options: PetshopSearchOptions = {},
  ) {
    this.products = productDocuments(executor);
    this.customers = customerDocuments(executor);
    this.pets = petDocuments(executor);
    this.sales = options.facts ? saleDocuments(executor) : undefined;
    this.visits = options.facts ? visitDocuments(executor) : undefined;
    this.#analytics = this.sales && this.visits && new SearchAnalytics(this.sales, this.visits);
    const productList = (locale: Locale) => new ProductSearchRepository(productEntries(DOC_LANGUAGE[locale], executor));
    this.#productLists = { 'pt-BR': productList('pt-BR'), 'en-US': productList('en-US'), 'it-IT': productList('it-IT') };
    const petList = (locale: Locale) => new PetSearchRepository(petEntries(DOC_LANGUAGE[locale], executor));
    this.#petLists = { 'pt-BR': petList('pt-BR'), 'en-US': petList('en-US'), 'it-IT': petList('it-IT') };
    this.#indexes = [
      { documents: this.products, settings: PRODUCTS_INDEX_SETTINGS, indexer: new ProductIndexer(this.products) },
      { documents: this.customers, settings: CUSTOMERS_INDEX_SETTINGS, indexer: new CustomerIndexer(this.customers) },
      { documents: this.pets, settings: PETS_INDEX_SETTINGS, indexer: new PetIndexer(this.pets) },
      ...(this.sales && this.visits
        ? [
            { documents: this.sales, settings: SALES_INDEX_SETTINGS, indexer: new SaleIndexer(this.sales) },
            { documents: this.visits, settings: VISITS_INDEX_SETTINGS, indexer: new VisitIndexer(this.visits) },
          ]
        : []),
    ];
  }

  open(repo: PetshopRepo): SearchReaders {
    const { locale } = repo.context;
    return {
      productList: this.#productLists[locale],
      // the situation's day by default: the request's today, as SQL's query ambient
      customerList: new CustomerSearchRepository(this.customers, () => repo.context.now().slice(0, 10)),
      petList: this.#petLists[locale],
      ...(this.#analytics && { analytics: this.#analytics }),
    };
  }

  ready(repo: PetshopRepo): Promise<void> {
    return this.#serial(async () => {
      for (const { documents, settings, indexer } of this.#indexes) {
        await documents.createIndex({ settings });
        if ((await documents.fetchCount(null)) === 0) await indexer.rebuild(repo);
      }
    });
  }

  changed(repo: PetshopRepo, changes: SearchChanges): Promise<void> {
    return this.#serial(async () => {
      for (const { indexer } of this.#indexes) await indexer.reindex(repo, changes);
    });
  }

  rebuild(repo: PetshopRepo): Promise<void> {
    return this.#serial(async () => {
      for (const { documents, settings, indexer } of this.#indexes) {
        await documents.createIndex({ settings });
        await indexer.rebuild(repo);
      }
    });
  }

  /** Runs the work after the index's writes already asked for (a failure does not stop the next ones). */
  #serial(work: () => Promise<void>): Promise<void> {
    const run = this.#queue.then(work);
    this.#queue = run.catch(() => undefined);
    return run;
  }
}
