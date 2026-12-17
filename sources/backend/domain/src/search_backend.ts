/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The search side of a backend: an index beside SQL, a read model written from it. SQL stays the source of truth (the
 * writes go there, in their transactions); the index answers some of the lists' reads, with the same criteria and the
 * same answers as the SQL repositories. The engine (Elasticsearch, Orama) is the implementation's business
 * (petshop-backend-search): nothing here names it.
 */
import type { CustomerListRepository } from './customer/customer_list_repository';
import type { PetListRepository } from './pet/pet_list_repository';
import type { PetshopRepo } from './petshop-repo';
import type { ProductListRepository } from './product/product_list_repository';

/**
 * What the writes report to the index, and the type of each one's keys: the keys a write touched in a collection the
 * index follows, or of a change it follows (a name read by other documents).
 */
export interface SearchKeys {
  /** Products written (a stock level's write reports its product). */
  products: number;
  /** Categories renamed (their products). */
  categories: number;
  /** Suppliers renamed (their products). */
  suppliers: number;
  /** Units created or deleted (every product holds a level per unit). */
  units: number;
  /** Units renamed (their customers hold the unit's name). */
  unitNames: number;
  /**
   * Customers whose document changed: their record or phones, their pets (the count), the visits of their pets and
   * their sales (the activity days).
   */
  customers: number;
  /** Customers renamed (their pets hold the customer's name). */
  customerNames: number;
  /** Pets written. */
  pets: number;
  /** Species renamed (their pets). */
  species: string;
  /** Breeds renamed (their pets). */
  breeds: number;
}

/** What a write reports to the index. */
export type SearchedCollection = keyof SearchKeys;

/** The keys a committed transaction wrote, by what they were reported as. */
export interface SearchChanges {
  get<C extends SearchedCollection>(collection: C): ReadonlySet<SearchKeys[C]> | undefined;
}

/** The reads the index answers, in a request's context. */
export interface SearchReaders {
  readonly productList: ProductListRepository;
  readonly customerList: CustomerListRepository;
  readonly petList: PetListRepository;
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
