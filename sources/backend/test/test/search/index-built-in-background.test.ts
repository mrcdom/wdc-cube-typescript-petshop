/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The search side built in the background, as the browser host builds it (`searchInBackground`, over one PGlite
 * session): the start does not wait for it; until it is built the lists, the panels and the reports answer over SQL
 * (the repos read the SQL repositories), the keys of the writes made meanwhile wait in the outbox and are indexed at the
 * end, and then the repos read the index — the same answers all along. `/_demo/state` tells where it stands. A restore builds it again the same
 * way. The build is held back by a gate, so the requests surely run before it.
 */
import { createPersistenceApi } from 'petshop-backend-persistence';
import type { PetshopRepo, SearchBackend } from 'petshop-backend-domain';
import { oramaSearch, ProductSearchRepository } from 'petshop-backend-search';
import { describe, expect, it } from 'vitest';
import { BACKEND, newStore, SEARCH, TODAY } from '../support/backends';
import { signedIn } from '../support/helpers';

/** The requests compared with the API over SQL: lists, panels, suggestions, the dashboard. */
const PATHS = [
  '/products?q=racao&unit=1&sort=stock:desc',
  '/products/facets?q=racao&unit=1',
  '/products/suggest?q=ra',
  '/customers?q=silva&sort=name:asc',
  '/customers/facets?q=silva',
  '/pets?q=labrador',
  '/pets/facets',
  '/dashboard?period=30d',
];

/** A search side whose builds wait for `open()`. */
function gated(): { side: SearchBackend; open: () => void } {
  const inner = oramaSearch();
  let open!: () => void;
  const gate = new Promise<void>((resolve) => (open = resolve));
  const side: SearchBackend = {
    engine: inner.engine,
    facts: inner.facts,
    open: (repo) => inner.open(repo),
    ready: async (repo) => {
      await gate;
      return inner.ready(repo);
    },
    changed: (repo, changes) => inner.changed(repo, changes),
    rebuild: async (repo) => {
      await gate;
      return inner.rebuild(repo);
    },
  };
  return { side, open };
}

describe.runIf(BACKEND === 'pglite' && SEARCH === 'orama')('the search index built in the background', () => {
  it('answers over SQL until built, indexes the writes made meanwhile, then reads the index', async () => {
    const store = newStore();
    const { side, open } = gated();
    const options = { database: store.database, today: () => TODAY, now: () => `${TODAY}T11:30`, config: { latencyMin: 0, latencyMax: 0 } };
    const api = createPersistenceApi({ ...options, search: side, searchInBackground: true });
    const sqlApi = createPersistenceApi(options);
    const repo = (): PetshopRepo => api.backend.open({ locale: 'pt-BR', today: () => TODAY, now: () => `${TODAY}T11:30`, user: null });

    // the start does not wait for the index
    await api.server.ready();
    expect(api.backend.demo.search()).toMatchObject({ engine: 'orama', facts: false, state: 'building' });
    expect(repo().productList).not.toBeInstanceOf(ProductSearchRepository);

    const client = await signedIn(api);
    const sql = await signedIn(sqlApi);
    for (const path of PATHS) expect(await client.json('GET', path), `building: ${path}`).toEqual(await sql.json('GET', path));
    const building = await client.json('GET', '/_demo/state');
    expect(building.search).toMatchObject({ engine: 'orama', state: 'building', indexes: [] });

    // a write while building: its keys wait in the outbox, indexed at the end of the build
    const outbox = async () => Number((await api.backend.executor.query(`SELECT count(*) AS n FROM search_outbox`, [])).rows[0]!['n']);
    await client.json('PUT', '/products/1', { name: 'Zqxwv held' });
    expect(api.backend.demo.search()?.state).toBe('building');
    expect(await outbox()).toBeGreaterThan(0);

    open();
    const built = await api.backend.searchBuilt();
    expect(built?.state).toBe('ready');
    expect(built?.indexes.map(({ index, documents }) => [index, documents > 0])).toEqual([
      ['products', true],
      ['customers', true],
      ['pets', true],
    ]);
    expect(repo().productList).toBeInstanceOf(ProductSearchRepository);
    expect(await outbox()).toBe(0);
    const held = await client.json('GET', '/products?q=zqxwv');
    expect(held.total).toBe(1);
    expect(held).toEqual(await sql.json('GET', '/products?q=zqxwv'));
    for (const path of PATHS) expect(await client.json('GET', path), `built: ${path}`).toEqual(await sql.json('GET', path));
    const ready = await client.json('GET', '/_demo/state');
    expect(ready.search).toMatchObject({ engine: 'orama', facts: false, state: 'ready' });

    // a write after the build: indexed after its commit, as on the server
    await client.json('PUT', '/products/2', { name: 'Zqxwv after' });
    expect(await outbox()).toBe(0);
    expect((await client.json('GET', '/products?q=zqxwv')).total).toBe(2);

    // a restore builds it again in the background: SQL answers meanwhile
    await client.json('POST', '/_demo/restore');
    expect(api.backend.demo.search()?.state).toBe('building');
    expect(repo().productList).not.toBeInstanceOf(ProductSearchRepository);
    expect((await client.json('GET', '/products?q=zqxwv')).total).toBe(0);
    expect((await api.backend.searchBuilt())?.state).toBe('ready');
    expect(repo().productList).toBeInstanceOf(ProductSearchRepository);
    expect((await client.json('GET', '/products?q=zqxwv')).total).toBe(0);
    for (const path of PATHS) expect(await client.json('GET', path), `restored: ${path}`).toEqual(await sql.json('GET', path));
  });
});
