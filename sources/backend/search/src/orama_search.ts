/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { oramaExecutor } from 'wdc-persistence-orama';
import { PetshopSearchBackend } from './petshop_search_backend';

/** Options of the search side in memory. */
export interface OramaSearchOptions {
  /** The most documents an index holds (20 000 by default: the demo has 5 000 products, the tests add some). */
  readonly maxDocuments?: number;
}

/** The search side over Orama, in memory (the tests, the self-contained build): built from SQL at the backend's start. */
export function oramaSearch(options: OramaSearchOptions = {}): PetshopSearchBackend {
  return new PetshopSearchBackend(oramaExecutor({ maxDocuments: options.maxDocuments ?? 20_000 }));
}
