/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The search side over Elasticsearch 9. Each index's name carries the version of what it declares (a hash of its
 * mapping and settings: `petshop-products-3f9a1c2e`): an index's mapping cannot change in place, so a release that
 * changes it (a new field, a subfield) finds no index of its version at the boot, creates it and fills it from SQL
 * (`ready`), and the old one is left to be dropped by hand.
 */
import { createHash } from 'node:crypto';
import { Client } from '@elastic/elasticsearch';
import { elasticExecutor, type EsExecutor } from 'wdc-persistence-elastic';
import { PetshopSearchBackend } from './petshop_search_backend';
import { PRODUCTS_INDEX_SETTINGS, productDocuments } from './product/product_documents';

/** Options of the search side over Elasticsearch. */
export interface ElasticSearchOptions {
  /** The cluster's address (`PETSHOP_ES_URL`); or `client`. */
  readonly node?: string;
  /** A client of the cluster (instead of `node`). */
  readonly client?: Client;
  /** Before each index's name (`petshop-` by default: `petshop-products-<version>`); the tests give each database its own. */
  readonly indexPrefix?: string;
}

/** The version of the indexes' declaration: the first 8 hex digits of the hash of their mappings and settings. */
export function indexVersion(): string {
  // the mapping is read from the declaration, with no search sent: no executor is needed
  const declared = { products: { mapping: productDocuments(undefined as unknown as EsExecutor).toIndexMapping(), settings: PRODUCTS_INDEX_SETTINGS } };
  return createHash('sha256').update(JSON.stringify(declared)).digest('hex').slice(0, 8);
}

/** The search side over Elasticsearch 9 (the Nest server with `PETSHOP_ES_URL`, the tests with a URL). */
export function elasticSearch(options: ElasticSearchOptions): PetshopSearchBackend {
  const client = options.client ?? new Client({ node: options.node! });
  const prefix = options.indexPrefix ?? 'petshop-';
  const version = indexVersion();
  return new PetshopSearchBackend(elasticExecutor(client, { resolveIndex: (key) => `${prefix}${key}-${version}` }));
}
