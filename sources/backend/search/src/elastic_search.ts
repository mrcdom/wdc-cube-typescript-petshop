/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The search side over Elasticsearch 9. Each index's name carries the version of what they declare (a hash of every
 * index's mapping and settings: `petshop-products-3f9a1c2e`, `petshop-customers-3f9a1c2e`): an index's mapping cannot
 * change in place, so a release that changes one (a new field, a subfield) finds no index of its version at the boot,
 * creates them and fills them from SQL (`ready`), and the old ones are left to be dropped by hand.
 */
import { createHash } from 'node:crypto';
import { Client } from '@elastic/elasticsearch';
import { elasticExecutor, type EsExecutor } from 'wdc-persistence-elastic';
import { PetshopSearchBackend } from './petshop_search_backend';
import { customerDocuments, CUSTOMERS_INDEX_SETTINGS } from './customer/customer_documents';
import { petDocuments, PETS_INDEX_SETTINGS } from './pet/pet_documents';
import { PRODUCTS_INDEX_SETTINGS, productDocuments } from './product/product_documents';
import { saleDocuments, SALES_INDEX_SETTINGS } from './sale/sale_documents';
import { visitDocuments, VISITS_INDEX_SETTINGS } from './visit/visit_documents';

/** Options of the search side over Elasticsearch. */
export interface ElasticSearchOptions {
  /** The cluster's address (`PETSHOP_ES_URL`); or `client`. */
  readonly node?: string;
  /** A client of the cluster (instead of `node`). */
  readonly client?: Client;
  /** Before each index's name (`petshop-` by default: `petshop-products-<version>`); the tests give each database its own. */
  readonly indexPrefix?: string;
}

/**
 * The version of the indexes' declaration (products, customers, pets, sales, visits): the first 8 hex digits of the
 * hash of their mappings and settings. One version for all of them: a release that changes one builds them all again.
 */
export function indexVersion(): string {
  // the mappings are read from the declarations, with no search sent: no executor is needed
  const none = undefined as unknown as EsExecutor;
  // prettier-ignore
  const declared = {
    products:  { mapping: productDocuments(none).toIndexMapping(),  settings: PRODUCTS_INDEX_SETTINGS },
    customers: { mapping: customerDocuments(none).toIndexMapping(), settings: CUSTOMERS_INDEX_SETTINGS },
    pets:      { mapping: petDocuments(none).toIndexMapping(),      settings: PETS_INDEX_SETTINGS },
    sales:     { mapping: saleDocuments(none).toIndexMapping(),     settings: SALES_INDEX_SETTINGS },
    visits:    { mapping: visitDocuments(none).toIndexMapping(),    settings: VISITS_INDEX_SETTINGS },
  };
  return createHash('sha256').update(JSON.stringify(declared)).digest('hex').slice(0, 8);
}

/**
 * The search side over Elasticsearch 9 (the Nest server with `PETSHOP_ES_URL`, the tests with a URL): the lists, and the
 * sales and the visits for the analytics.
 */
export function elasticSearch(options: ElasticSearchOptions): PetshopSearchBackend {
  const client = options.client ?? new Client({ node: options.node! });
  const prefix = options.indexPrefix ?? 'petshop-';
  const version = indexVersion();
  // the facts too: Elasticsearch answers the analytics' aggregates
  return new PetshopSearchBackend(elasticExecutor(client, { resolveIndex: (key) => `${prefix}${key}-${version}` }), { engine: 'elasticsearch', facts: true });
}
