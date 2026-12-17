/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { Client } from '@elastic/elasticsearch';
import { elasticExecutor } from 'wdc-persistence-elastic';
import { PetshopSearchBackend } from './petshop_search_backend';

/** Options of the search side over Elasticsearch. */
export interface ElasticSearchOptions {
  /** The cluster's address (`PETSHOP_ES_URL`); or `client`. */
  readonly node?: string;
  /** A client of the cluster (instead of `node`). */
  readonly client?: Client;
  /** Before each index's name (`petshop-` by default: `petshop-products`); the tests give each database its own. */
  readonly indexPrefix?: string;
}

/** The search side over Elasticsearch 9 (the Nest server with `PETSHOP_ES_URL`, the tests with a URL). */
export function elasticSearch(options: ElasticSearchOptions): PetshopSearchBackend {
  const client = options.client ?? new Client({ node: options.node! });
  const prefix = options.indexPrefix ?? 'petshop-';
  return new PetshopSearchBackend(elasticExecutor(client, { resolveIndex: (key) => `${prefix}${key}` }));
}
