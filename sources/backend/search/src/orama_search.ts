/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { oramaExecutor } from 'wdc-persistence-orama';
import { PetshopSearchBackend } from './petshop_search_backend';

/** Options of the search side in memory. */
export interface OramaSearchOptions {
  /**
   * The most documents an index holds (20 000 by default: the demo has 5 000 products, the tests add some; with the
   * facts, 60 000: the demo has about 20 000 sales and 25 000 visits).
   */
  readonly maxDocuments?: number;
  /** Whether the index holds the sales and the visits and answers the analytics (`PetshopSearchOptions.facts`). */
  readonly facts?: boolean;
}

/** The search side over Orama, in memory (the tests, the self-contained build): built from SQL at the backend's start. */
export function oramaSearch(options: OramaSearchOptions = {}): PetshopSearchBackend {
  const facts = options.facts ?? false;
  const maxDocuments = options.maxDocuments ?? (facts ? 60_000 : 20_000);
  return new PetshopSearchBackend(oramaExecutor({ maxDocuments }), { engine: 'orama', facts });
}
