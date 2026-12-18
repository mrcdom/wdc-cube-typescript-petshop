/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The pet shop's search side over an executor of `wdc-persistence-elastic` (Elasticsearch, or Orama in memory): the
 * indexes' mappings (products, customers, pets), their readers and their indexers; with the facts (`facts`), the sales
 * and the visits too, whose aggregates the dashboard and the reports read. The index's writes go one after the other
 * (`#serial`): two transactions committed one after the other are indexed in that order, each reading SQL after its
 * commit. Each build is timed (`IndexBuilt`).
 *
 * A full build: with an index store (`IndexStore`: Elasticsearch's aliases) it fills a new physical index and moves the
 * alias onto it, the old one deleted; the readers read the old one until then. Without (Orama), it writes over the
 * index in place and deletes the documents of the rows no longer there (`dropAbsent`).
 */
import type { IndexBuilt, Locale, PetshopRepo, SearchBackend, SearchChanges, SearchReaders } from 'petshop-backend-domain';
import type { DocQuery, EsExecutor } from 'wdc-persistence-elastic';
import type { CustomerDocument } from './customer/customer_document';
import { customerDocuments, CUSTOMERS_INDEX, CUSTOMERS_INDEX_SETTINGS } from './customer/customer_documents';
import { CustomerIndexer } from './customer/customer_indexer';
import { CustomerSearchRepository } from './customer/customer_search_repository';
import type { PetDocument } from './pet/pet_document';
import type { PetEntry } from './pet/pet_entry';
import { petDocuments, PETS_INDEX, PETS_INDEX_SETTINGS } from './pet/pet_documents';
import { petEntries } from './pet/pet_entries';
import { PetIndexer } from './pet/pet_indexer';
import { PetSearchRepository } from './pet/pet_search_repository';
import type { ProductDocument } from './product/product_document';
import type { ProductEntry } from './product/product_entry';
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
import { dropAbsent } from './drop_absent';
import type { IndexStore } from './index_store';

/** Options of the search side. */
export interface PetshopSearchOptions {
  /** The engine's name (`SearchBackend.engine`). */
  readonly engine: string;
  /**
   * Whether the index holds the sales and the visits, and answers the analytics (`PetshopRepo.analytics`) with its
   * aggregates: Elasticsearch; Orama when asked (`oramaSearch({ facts })`). Without: the analytics stay on SQL.
   */
  readonly facts?: boolean;
  /** Where the physical indexes live (Elasticsearch: an alias over each); none: built in place (Orama). */
  readonly store?: IndexStore;
  /**
   * Whether the engine answers, asked first by each start and full build (`ready`, `rebuild`): it fails at once when
   * the engine is down, so the start goes on over SQL without waiting for the client's own retries (Elasticsearch: one
   * request with no retries and a short timeout); none: the build's first request asks it.
   */
  readonly probe?: () => Promise<void>;
}

/** An index: its documents, its settings and its indexer. */
interface SearchIndex {
  readonly name: string;
  readonly documents: DocQuery<{ id?: number }>;
  readonly settings: { readonly [key: string]: unknown };
  readonly indexer: {
    writeAll(repo: PetshopRepo, executor?: EsExecutor): Promise<number[]>;
    reindex(repo: PetshopRepo, changes: SearchChanges): Promise<void>;
  };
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
  readonly #productEntries: Readonly<Record<Locale, DocQuery<ProductEntry>>>;
  readonly #petEntries: Readonly<Record<Locale, DocQuery<PetEntry>>>;
  readonly #indexes: readonly SearchIndex[];
  readonly #store: IndexStore | undefined;
  readonly #probe: (() => Promise<void>) | undefined;
  #queue: Promise<unknown> = Promise.resolve();

  constructor(
    readonly executor: EsExecutor,
    options: PetshopSearchOptions,
  ) {
    this.engine = options.engine;
    this.facts = options.facts ?? false;
    this.#store = options.store;
    this.#probe = options.probe;
    this.products = productDocuments(executor);
    this.customers = customerDocuments(executor);
    this.pets = petDocuments(executor);
    this.sales = options.facts ? saleDocuments(executor) : undefined;
    this.visits = options.facts ? visitDocuments(executor) : undefined;
    this.#analytics = this.sales && this.visits && new SearchAnalytics(this.sales, this.visits);
    const products = (locale: Locale) => productEntries(DOC_LANGUAGE[locale], executor);
    this.#productEntries = { 'pt-BR': products('pt-BR'), 'en-US': products('en-US'), 'it-IT': products('it-IT') };
    const pets = (locale: Locale) => petEntries(DOC_LANGUAGE[locale], executor);
    this.#petEntries = { 'pt-BR': pets('pt-BR'), 'en-US': pets('en-US'), 'it-IT': pets('it-IT') };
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
    // the keys from the index, the rows from the request's SQL repositories
    return {
      productList: new ProductSearchRepository(this.#productEntries[locale], repo.products),
      // the situation's day by default: the request's today, as SQL's query ambient
      customerList: new CustomerSearchRepository(this.customers, () => repo.context.now().slice(0, 10), repo.customers),
      petList: new PetSearchRepository(this.#petEntries[locale], repo.pets),
      ...(this.#analytics && { analytics: this.#analytics }),
    };
  }

  ready(repo: PetshopRepo): Promise<readonly IndexBuilt[]> {
    return this.#serial(async () => {
      await this.#probe?.();
      const built: IndexBuilt[] = [];
      for (const index of this.#indexes) {
        if (await this.#current(index)) continue;
        built.push(await this.#build(index, repo));
      }
      await this.#store?.sweep(this.#indexes.map((index) => index.name));
      return built;
    });
  }

  changed(repo: PetshopRepo, changes: SearchChanges): Promise<void> {
    return this.#serial(async () => {
      for (const { indexer } of this.#indexes) await indexer.reindex(repo, changes);
    });
  }

  /** The engine's probe (`PetshopSearchOptions.probe`); none: it answers. */
  async probe(): Promise<void> {
    await this.#probe?.();
  }

  rebuild(repo: PetshopRepo): Promise<readonly IndexBuilt[]> {
    return this.#serial(async () => {
      await this.#probe?.();
      const built: IndexBuilt[] = [];
      for (const index of this.#indexes) built.push(await this.#build(index, repo));
      await this.#store?.sweep(this.#indexes.map((index) => index.name));
      return built;
    });
  }

  /**
   * Whether an index needs no build at the start: of this version (the alias's, on Elasticsearch; created when missing
   * in place) and not empty.
   */
  async #current({ documents, settings, name }: SearchIndex): Promise<boolean> {
    if (this.#store) {
      if ((await this.#store.check(name)) === 'build') return false;
    } else {
      await documents.createIndex({ settings });
    }
    return (await documents.fetchCount(null)) > 0;
  }

  /** Builds an index from SQL, timed: into a new physical index behind the alias, or over the index in place. */
  async #build({ name, documents, settings, indexer }: SearchIndex, repo: PetshopRepo): Promise<IndexBuilt> {
    const started = performance.now();
    let written: number;
    if (this.#store) {
      const fresh = this.#store.fresh(name);
      try {
        await documents.createIndex({ settings, executor: fresh.executor });
        written = (await indexer.writeAll(repo, fresh.executor)).length;
        await fresh.publish();
      } catch (caught) {
        await fresh.discard().catch(() => undefined);
        throw caught;
      }
    } else {
      await documents.createIndex({ settings });
      const ids = await indexer.writeAll(repo);
      await dropAbsent(documents, ids);
      written = ids.length;
    }
    return { index: name, documents: written, ms: Math.round(performance.now() - started) };
  }

  /** Runs the work after the index's writes already asked for (a failure does not stop the next ones). */
  #serial<T>(work: () => Promise<T>): Promise<T> {
    const run = this.#queue.then(work);
    this.#queue = run.catch(() => undefined);
    return run;
  }
}
