/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The search side of a backend: an index beside SQL, a read model written from it. SQL stays the source of truth (the
 * writes go there, in their transactions); the index answers some of the lists' reads, with the same criteria and the
 * same answers as the SQL repositories. The engine (Elasticsearch, Orama) is the implementation's business
 * (petshop-backend-search): nothing here names it.
 */
import type { PetshopAnalytics } from './analytics/petshop_analytics';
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
  /** Sales written (their items and payments too). */
  sales: number;
  /** Visits written (their services too). */
  visits: number;
  /** Users renamed (their sales hold the seller's name). */
  userNames: number;
  /** Products moved to another category (their sales' items hold the category). */
  productCategories: number;
  /** Categories moved under another parent (the sales' items of their products hold the top category). */
  categoryParents: number;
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
  /** The aggregates of the dashboard and the reports, and the sale export; absent when the index has no facts (SQL answers). */
  readonly analytics?: PetshopAnalytics;
}

/** An index built from SQL (`SearchBackend.ready`, `rebuild`): its name, how many documents and how long it took. */
export interface IndexBuilt {
  readonly index: string;
  readonly documents: number;
  readonly ms: number;
}

/**
 * Where a backend's search side stands (`DemoControl.search`): `building` — the readers answer over SQL, the writes
 * wait to be indexed after the build; `ready` — the index answers; `failed` — the build failed, SQL answers; `down` —
 * built, but the engine stopped answering (a write or a read found it out of reach): SQL answers, the writes wait in
 * the outbox, and once a probe finds it again it is `ready`, the rows drained; `degraded` — built, but a commit's
 * drain took longer than the commit waits (a cluster that hangs): SQL answers and the commits do not wait, until that
 * drain ends (`ready`) or finds the engine out of reach (`down`).
 */
export interface SearchStatus {
  readonly engine: string;
  readonly facts: boolean;
  readonly state: 'building' | 'ready' | 'failed' | 'down' | 'degraded';
  /** The indexes the last build wrote (none when the index was already full). */
  readonly indexes: readonly IndexBuilt[];
  /** How long the last build took, the writes made meanwhile included (ms); 0 while building. */
  readonly ms: number;
}

/** The search side a backend may have (`PersistenceBackendOptions.search`). */
export interface SearchBackend {
  /** Which engine answers (`orama`, `elasticsearch`), for the logs and the demo's state. */
  readonly engine: string;
  /** Whether the index holds the facts (the sales and the visits) and answers the analytics (`SearchReaders.analytics`). */
  readonly facts: boolean;
  /** The readers over the index, in the context of the request's repo (its language). */
  open(repo: PetshopRepo): SearchReaders;
  /**
   * Prepares the index at the backend's start: builds it from SQL (`repo`) when it is missing, empty or (an engine
   * that keeps it) of another version. Answers the indexes it built (none when every one was ready).
   */
  ready(repo: PetshopRepo): Promise<readonly IndexBuilt[]>;
  /**
   * Brings the index in step with what transactions wrote, after their commit (the outbox's rows): reads the documents
   * touched from SQL (`repo`) and writes them, seen by the next read. A failure is the caller's: the committed write
   * stands, and its keys are retried.
   */
  changed(repo: PetshopRepo, changes: SearchChanges): Promise<void>;
  /** Writes the whole index again from SQL (after the seed's load, a demo restore); answers each index built. */
  rebuild(repo: PetshopRepo): Promise<readonly IndexBuilt[]>;
  /**
   * Whether the engine answers: fails at once when it is out of reach (no retries, a short timeout). Asked by the
   * backend before draining again a side found `down`; none: an engine that is never out of reach (Orama in memory).
   * An engine out of reach makes the other calls fail with `OfflineException` (wdc-persistence-domain).
   */
  probe?(): Promise<void>;
}
