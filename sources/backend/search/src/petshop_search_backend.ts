/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The pet shop's search side over an executor of `wdc-persistence-elastic` (Elasticsearch, or Orama in memory): the
 * index's mappings, its readers and its indexer. The index's writes go one after the other (`#serial`): two
 * transactions committed one after the other are indexed in that order, each reading SQL after its commit.
 */
import type { Locale, PetshopRepo, SearchBackend, SearchChanges, SearchReaders } from 'petshop-backend-domain';
import type { DocQuery, EsExecutor } from 'wdc-persistence-elastic';
import type { ProductDocument } from './product/product_document';
import { productDocuments, PRODUCTS_INDEX_SETTINGS } from './product/product_documents';
import { DOC_LANGUAGE, productEntries } from './product/product_entries';
import { ProductIndexer } from './product/product_indexer';
import { ProductSearchRepository } from './product/product_search_repository';

export class PetshopSearchBackend implements SearchBackend {
  /** The products' documents, every language (the writes and the index's mapping). */
  readonly products: DocQuery<ProductDocument>;
  readonly #lists: Readonly<Record<Locale, ProductSearchRepository>>;
  readonly #indexer: ProductIndexer;
  #queue: Promise<unknown> = Promise.resolve();

  constructor(readonly executor: EsExecutor) {
    this.products = productDocuments(executor);
    const list = (locale: Locale) => new ProductSearchRepository(productEntries(DOC_LANGUAGE[locale], executor));
    this.#lists = { 'pt-BR': list('pt-BR'), 'en-US': list('en-US'), 'it-IT': list('it-IT') };
    this.#indexer = new ProductIndexer(this.products);
  }

  open(repo: PetshopRepo): SearchReaders {
    return { productList: this.#lists[repo.context.locale] };
  }

  ready(repo: PetshopRepo): Promise<void> {
    return this.#serial(async () => {
      await this.products.createIndex({ settings: PRODUCTS_INDEX_SETTINGS });
      if ((await this.products.fetchCount(null)) === 0) await this.#indexer.rebuild(repo);
    });
  }

  changed(repo: PetshopRepo, changes: SearchChanges): Promise<void> {
    return this.#serial(() => this.#indexer.reindex(repo, changes));
  }

  rebuild(repo: PetshopRepo): Promise<void> {
    return this.#serial(async () => {
      await this.products.createIndex({ settings: PRODUCTS_INDEX_SETTINGS });
      await this.#indexer.rebuild(repo);
    });
  }

  /** Runs the work after the index's writes already asked for (a failure does not stop the next ones). */
  #serial(work: () => Promise<void>): Promise<void> {
    const run = this.#queue.then(work);
    this.#queue = run.catch(() => undefined);
    return run;
  }
}
