/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The search side of a backend: an index beside SQL, a read model written from it. SQL stays the source of truth (the
 * writes go there, in their transactions); the index answers some of the lists' reads, with the same criteria and the
 * same answers as the SQL repositories. The engine (Elasticsearch, Orama) is the implementation's business
 * (petshop-backend-search): nothing here names it.
 */
import type { PetshopRepo } from './petshop-repo';
import type { ProductListRepository } from './product/product_list_repository';
import type { CollectionName } from './schema';

/** The collections whose writes the index follows (a stock level's write reports its product). */
export type SearchedCollection = Extract<CollectionName, 'products' | 'categories' | 'suppliers' | 'units'>;

/** The keys a committed transaction wrote, by collection. */
export type SearchChanges = ReadonlyMap<SearchedCollection, ReadonlySet<number>>;

/** The reads the index answers, in a request's context. */
export interface SearchReaders {
  readonly productList: ProductListRepository;
}

/** The search side a backend may have (`PersistenceBackendOptions.search`). */
export interface SearchBackend {
  /** The readers over the index, in the context of the request's repo (its language). */
  open(repo: PetshopRepo): SearchReaders;
  /**
   * Prepares the index at the backend's start: creates it when missing and builds it from SQL (`repo`) when it is
   * empty.
   */
  ready(repo: PetshopRepo): Promise<void>;
  /**
   * Brings the index in step with what a transaction wrote, after its commit: reads the documents touched from SQL
   * (`repo`) and writes them, seen by the next read. A failure is the caller's to log: the committed write stands.
   */
  changed(repo: PetshopRepo, changes: SearchChanges): Promise<void>;
  /** Writes the whole index again from SQL (after the seed's load, a demo restore). */
  rebuild(repo: PetshopRepo): Promise<void>;
}
