/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The pet shop's search side over an executor of `wdc-persistence-elastic` (Elasticsearch, or Orama in memory): the
 * indexes' mappings (products, customers, pets), their readers and their indexers; with the facts (`facts`), the sales
 * and the visits too, whose aggregates the dashboard and the reports read. The index's writes go one after the other
 * (`#serial`): two transactions committed one after the other are indexed in that order, each reading SQL after its
 * commit. Each build is timed (`IndexBuilt`).
 */
import type { IndexBuilt, Locale, PetshopRepo, SearchBackend, SearchChanges, SearchReaders } from 'petshop-backend-domain';
import type { DocQuery, EsExecutor } from 'wdc-persistence-elastic';
import type { CustomerDocument } from './customer/customer_document';
import { customerDocuments, CUSTOMERS_INDEX, CUSTOMERS_INDEX_SETTINGS } from './customer/customer_documents';
import { CustomerIndexer } from './customer/customer_indexer';
import { CustomerSearchRepository } from './customer/customer_search_repository';
import type { PetDocument } from './pet/pet_document';
import { petDocuments, PETS_INDEX, PETS_INDEX_SETTINGS } from './pet/pet_documents';
import { petEntries } from './pet/pet_entries';
import { PetIndexer } from './pet/pet_indexer';
import { PetSearchRepository } from './pet/pet_search_repository';
import type { ProductDocument } from './product/product_document';
import { productDocuments, PRODUCTS_INDEX, PRODUCTS_INDEX_SETTINGS } from './product/product_documents';
import { DOC_LANGUAGE, productEntries } from './product/product_entries';
import { ProductIndexer } from './product/product_indexer';
import { ProductSearchRepository } from './product/product_search_repository';
import { SearchAnalytics } from './analytics/search_analytics';
import type { SaleDocument } from './sale/sale_document';
import { saleDocuments, SALES_INDEX, SALES_INDEX_SETTINGS } from './sale/sale_documents';
import { SaleIndexer } from './sale/sale_indexer';
import type { VisitDocument } from './visit/visit_document';
import { visitDocuments, VISITS_INDEX, VISITS_INDEX_SETTINGS } from './visit/visit_documents';
import { VisitIndexer } from './visit/visit_indexer';

/** Options of the search side. */
export interface PetshopSearchOptions {
  /** The engine's name (`SearchBackend.engine`). */
  readonly engine: string;
  /**
   * Whether the index holds the sales and the visits, and answers the analytics (`PetshopRepo.analytics`) with its
   * aggregates: Elasticsearch; Orama when asked (`oramaSearch({ facts })`). Without: the analytics stay on SQL.
   */
  readonly facts?: boolean;
}

/** An index: its documents, its settings and its indexer. */
interface SearchIndex {
  readonly name: string;
  readonly documents: DocQuery<object>;
  readonly settings: { readonly [key: string]: unknown };
  readonly indexer: { rebuild(repo: PetshopRepo): Promise<number>; reindex(repo: PetshopRepo, changes: SearchChanges): Promise<void> };
}

export class PetshopSearchBackend implements SearchBackend {
  readonly engine: string;
  readonly facts: boolean;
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
    options: PetshopSearchOptions,
  ) {
    this.engine = options.engine;
    this.facts = options.facts ?? false;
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
      { name: PRODUCTS_INDEX, documents: this.products, settings: PRODUCTS_INDEX_SETTINGS, indexer: new ProductIndexer(this.products) },
      { name: CUSTOMERS_INDEX, documents: this.customers, settings: CUSTOMERS_INDEX_SETTINGS, indexer: new CustomerIndexer(this.customers) },
      { name: PETS_INDEX, documents: this.pets, settings: PETS_INDEX_SETTINGS, indexer: new PetIndexer(this.pets) },
      ...(this.sales && this.visits
        ? [
            { name: SALES_INDEX, documents: this.sales, settings: SALES_INDEX_SETTINGS, indexer: new SaleIndexer(this.sales) },
            { name: VISITS_INDEX, documents: this.visits, settings: VISITS_INDEX_SETTINGS, indexer: new VisitIndexer(this.visits) },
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

  ready(repo: PetshopRepo): Promise<readonly IndexBuilt[]> {
    return this.#serial(async () => {
      const built: IndexBuilt[] = [];
      for (const index of this.#indexes) {
        await index.documents.createIndex({ settings: index.settings });
        if ((await index.documents.fetchCount(null)) === 0) built.push(await this.#build(index, repo));
      }
      return built;
    });
  }

  changed(repo: PetshopRepo, changes: SearchChanges): Promise<void> {
    return this.#serial(async () => {
      for (const { indexer } of this.#indexes) await indexer.reindex(repo, changes);
    });
  }

  rebuild(repo: PetshopRepo): Promise<readonly IndexBuilt[]> {
    return this.#serial(async () => {
      const built: IndexBuilt[] = [];
      for (const index of this.#indexes) {
        await index.documents.createIndex({ settings: index.settings });
        built.push(await this.#build(index, repo));
      }
      return built;
    });
  }

  /** Builds an index from SQL, timed. */
  async #build({ name, indexer }: SearchIndex, repo: PetshopRepo): Promise<IndexBuilt> {
    const started = performance.now();
    const documents = await indexer.rebuild(repo);
    return { index: name, documents, ms: Math.round(performance.now() - started) };
  }

  /** Runs the work after the index's writes already asked for (a failure does not stop the next ones). */
  #serial<T>(work: () => Promise<T>): Promise<T> {
    const run = this.#queue.then(work);
    this.#queue = run.catch(() => undefined);
    return run;
  }
}
