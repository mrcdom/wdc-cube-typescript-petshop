/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The Elasticsearch indexes behind aliases: each logical index (`<prefix>products`) is an alias over a physical one of
 * the current version (`<prefix>products-<version>-<stamp>`). At the start an alias over another version is built
 * again into a new physical index and moved onto it, the old one deleted; the physical indexes of the prefix no alias
 * points at (an older version, the names of before the aliases, a build that failed) are deleted, and nothing else. A
 * restore builds every index anew the same way; a restart over indexes of the current version builds none.
 */
import { Client as EsClient } from '@elastic/elasticsearch';
import { createPersistenceApi } from 'petshop-backend-persistence';
import { elasticSearch, indexAlias, indexVersion } from 'petshop-backend-search/node';
import { describe, expect, it } from 'vitest';
import { BACKEND, closeAfter, deleteEsIndices, newStore, SEARCH, TODAY } from '../support/backends';
import { signedIn } from '../support/helpers';

const KEYS = ['products', 'customers', 'pets', 'sales', 'visits'];

describe.runIf(BACKEND === 'pg' && SEARCH === 'elastic')('the Elasticsearch indexes behind aliases', () => {
  it('builds an alias of another version anew, sweeps the leftovers, swaps on a restore', async () => {
    const client = new EsClient({ node: process.env['PETSHOP_ES_URL']! });
    const prefix = `petshop-t-alias-${process.pid}-${Math.random().toString(36).slice(2, 8)}-`;
    const version = indexVersion();
    try {
      // an alias over an older version, an index of the names before the aliases, a build that failed, and another index
      await client.indices.create({ index: `${prefix}products-00000000-1`, aliases: { [indexAlias(prefix, 'products')]: {} } });
      await client.indices.create({ index: `${prefix}customers-0badf00d` });
      await client.indices.create({ index: `${prefix}pets-${version}-5` });
      await client.indices.create({ index: `${prefix}other` });

      const store = newStore();
      const options = { database: store.database, today: () => TODAY, now: () => `${TODAY}T11:30`, config: { latencyMin: 0, latencyMax: 0 } };
      const api = createPersistenceApi({ ...options, search: elasticSearch({ client, indexPrefix: prefix }) });
      closeAfter(api.backend);
      await api.server.ready();

      /** Each alias's physical index, and every index of the prefix. */
      const layout = async () => {
        const found = (await client.indices.get({ index: `${prefix}*`, features: ['aliases'] })) as Record<string, { aliases?: object }>;
        const behind: Record<string, string[]> = {};
        for (const [index, { aliases }] of Object.entries(found)) for (const alias of Object.keys(aliases ?? {})) (behind[alias] ??= []).push(index);
        return { behind, indexes: Object.keys(found).sort() };
      };
      const first = await layout();
      for (const key of KEYS) {
        expect(first.behind[indexAlias(prefix, key)], key).toHaveLength(1);
        expect(first.behind[indexAlias(prefix, key)]![0]).toMatch(new RegExp(`^${prefix}${key}-${version}-\\d+$`));
      }
      // the leftovers are gone; what is not one of the indexes stays
      expect(first.indexes).toEqual([...KEYS.map((key) => first.behind[indexAlias(prefix, key)]![0]!), `${prefix}other`].sort());
      expect((api.backend.demo.search()?.indexes ?? []).map((built) => built.index)).toEqual(KEYS);

      // the lists read the aliases: the same answers as SQL
      const sqlApi = createPersistenceApi(options);
      const [client1, sql] = [await signedIn(api), await signedIn(sqlApi)];
      for (const path of ['/products?q=racao&sort=price:desc', '/customers?q=silva', '/pets?q=labrador']) {
        expect(await client1.json('GET', path), path).toEqual(await sql.json('GET', path));
      }

      // a restore fills new physical indexes and moves the aliases onto them, the old ones deleted
      await client1.json('POST', '/_demo/restore');
      const restored = await layout();
      for (const key of KEYS) {
        const alias = indexAlias(prefix, key);
        expect(restored.behind[alias], key).toHaveLength(1);
        expect(restored.behind[alias]![0]).not.toBe(first.behind[alias]![0]);
      }
      expect(restored.indexes).toHaveLength(KEYS.length + 1);

      // a restart over the current version builds nothing
      const again = createPersistenceApi({ ...options, search: elasticSearch({ client, indexPrefix: prefix }) });
      closeAfter(again.backend);
      await again.server.ready();
      expect(again.backend.demo.search()).toMatchObject({ state: 'ready', indexes: [] });
      expect((await layout()).indexes).toEqual(restored.indexes);
    } finally {
      await deleteEsIndices(client, prefix);
      await client.close();
    }
  });
});
