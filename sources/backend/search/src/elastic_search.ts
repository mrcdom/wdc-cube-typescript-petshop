/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The search side over Elasticsearch 9. Each logical index is an alias (`petshop-products`) over a physical index named
 * after the version of what the indexes declare and the moment of its build (`petshop-products-3f9a1c2e-1765900000000`;
 * the version is a hash of every index's mapping and settings). The readers and the writes after each commit name the
 * alias. A full build (a new version at the boot, the seed's load, a demo restore) fills a new physical index, then
 * moves the alias onto it and deletes the old one in one atomic `_aliases` call: the readers read the old index until
 * then, and an index's mapping, which cannot change in place, changes this way. At the end of each start and full
 * build, the physical indexes of the prefix that no alias points at (older versions, a build that failed, the indexes
 * named by version alone before the aliases) are deleted. Each start and full build asks the cluster first with one
 * request of its own (no retries, a short timeout): a cluster down fails it at once. The readers and the writes after
 * each commit run without the client's retries and with a short timeout too, so a cluster that goes down after the
 * start fails them at once (`OfflineException`) and the backend reads SQL until it is back.
 */
import { createHash } from 'node:crypto';
import { Client } from '@elastic/elasticsearch';
import { elasticExecutor, type EsExecutor } from 'wdc-persistence-elastic';
import { PetshopSearchBackend } from './petshop_search_backend';
import { customerDocuments, CUSTOMERS_INDEX_SETTINGS } from './customer/customer_documents';
import type { FreshIndex, IndexStore } from './index_store';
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
  /** Before each index's name (`petshop-` by default: `petshop-products`); the tests give each database its own. */
  readonly indexPrefix?: string;
  /**
   * How long the probe of each start and full build waits for the cluster (`PROBE_TIMEOUT_MS` by default): one request
   * with no retries of the client's own, so a cluster down fails the start at once (with the client's defaults, about
   * 8 s of retries) and the build goes on in the background, with the backoff.
   */
  readonly probeTimeoutMs?: number;
  /**
   * How long each request of the readers and of the outbox's drains waits (`REQUEST_TIMEOUT_MS` by default), with no
   * retries of the client's own: a cluster out of reach fails a write's drain at once (with the client's defaults,
   * about 8 s of retries per write), and the backend marks the side `down`. The full builds keep the client's own.
   */
  readonly requestTimeoutMs?: number;
}

/** The requests' timeout by default (the readers', the drains'). */
export const REQUEST_TIMEOUT_MS = 5_000;

/** The probe's timeout by default: a cluster up answers it in milliseconds. */
export const PROBE_TIMEOUT_MS = 2_000;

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

/** The alias of a logical index: the prefix and the key (`petshop-products`). */
export function indexAlias(prefix: string, key: string): string {
  return `${prefix}${key}`;
}

/** A physical index of a logical one: the alias, the version and a stamp (`petshop-products-3f9a1c2e-1765900000000`). */
export function physicalIndex(prefix: string, key: string, version: string, stamp: number): string {
  return `${indexAlias(prefix, key)}-${version}-${stamp}`;
}

/** The status of a client's error (404 for an alias or an index that is not there). */
function statusOf(caught: unknown): number | undefined {
  return (caught as { meta?: { statusCode?: number } } | undefined)?.meta?.statusCode;
}

/** The aliases over physical indexes on a cluster, under a prefix. */
class ElasticIndexStore implements IndexStore {
  #stamp = 0;

  constructor(
    readonly client: Client,
    readonly prefix: string,
    readonly version: string,
  ) {}

  /** The physical indexes the alias points at (none: no alias). */
  async #targets(key: string): Promise<string[]> {
    try {
      return Object.keys(await this.client.indices.getAlias({ name: indexAlias(this.prefix, key) }));
    } catch (caught) {
      if (statusOf(caught) === 404) return [];
      throw caught;
    }
  }

  async check(key: string): Promise<'current' | 'build'> {
    const targets = await this.#targets(key);
    const own = `${indexAlias(this.prefix, key)}-${this.version}-`;
    return targets.length === 1 && targets[0]!.startsWith(own) ? 'current' : 'build';
  }

  fresh(key: string): FreshIndex {
    // a stamp that grows even within one millisecond
    this.#stamp = Math.max(this.#stamp + 1, Date.now());
    const name = physicalIndex(this.prefix, key, this.version, this.#stamp);
    const alias = indexAlias(this.prefix, key);
    const prefix = this.prefix;
    return {
      executor: elasticExecutor(this.client, { resolveIndex: (other) => (other === key ? name : indexAlias(prefix, other)) }),
      publish: async () => {
        const old = await this.#targets(key);
        // in one call: the alias onto the new index, the old ones deleted
        await this.client.indices.updateAliases({
          actions: [{ add: { index: name, alias } }, ...old.filter((index) => index !== name).map((index) => ({ remove_index: { index } }))],
        });
      },
      discard: async () => {
        await this.client.indices.delete({ index: name, ignore_unavailable: true });
      },
    };
  }

  async sweep(keys: readonly string[]): Promise<void> {
    let found: Record<string, { aliases?: Record<string, unknown> }>;
    try {
      found = (await this.client.indices.get({ index: `${this.prefix}*`, features: ['aliases'] })) as typeof found;
    } catch (caught) {
      if (statusOf(caught) === 404) return;
      throw caught;
    }
    // a physical index of one of the logical ones, of this prefix (not of a longer one): `<key>-<version>[-<stamp>]`
    const ours = new RegExp(`^(?:${keys.join('|')})-[0-9a-f]{8}(?:-\\d+)?$`);
    const orphans = Object.entries(found)
      .filter(([index, { aliases }]) => ours.test(index.slice(this.prefix.length)) && Object.keys(aliases ?? {}).length === 0)
      .map(([index]) => index);
    if (orphans.length > 0) await this.client.indices.delete({ index: orphans, ignore_unavailable: true });
  }
}

/**
 * The search side over Elasticsearch 9 (the Nest server with `PETSHOP_ES_URL`, the tests with a URL): the lists, and the
 * sales and the visits for the analytics.
 */
export function elasticSearch(options: ElasticSearchOptions): PetshopSearchBackend {
  const client = options.client ?? new Client({ node: options.node! });
  const prefix = options.indexPrefix ?? 'petshop-';
  // the builds over the client as given (its retries); the requests' reads and the drains' writes over a child with none
  const store = new ElasticIndexStore(client, prefix, indexVersion());
  const requests = client.child({ maxRetries: 0, requestTimeout: options.requestTimeoutMs ?? REQUEST_TIMEOUT_MS });
  // the facts too: Elasticsearch answers the analytics' aggregates
  return new PetshopSearchBackend(elasticExecutor(requests, { resolveIndex: (key) => indexAlias(prefix, key) }), {
    engine: 'elasticsearch',
    facts: true,
    store,
    probe: async () => {
      await client.info(undefined, { maxRetries: 0, requestTimeout: options.probeTimeoutMs ?? PROBE_TIMEOUT_MS });
    },
  });
}
