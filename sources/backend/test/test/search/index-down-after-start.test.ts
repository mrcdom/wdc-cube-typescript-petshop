/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The index going down after the start: the search side built and ready, then its writes and its probe go to an
 * Elasticsearch address that refuses (`http://127.0.0.1:9`, a client with its defaults: the requests' child has no
 * retries), then back to the run's own (Orama or Elasticsearch). The first write's drain fails at once and marks the
 * side `down`; meanwhile every write answers at once (its rows wait in the outbox) and the lists answer over SQL, the
 * same answers as an API without a search side; the sweeper probes, and once the index answers the side is `ready`
 * again, the rows indexed and the lists read the index.
 */
import { createPersistenceApi } from 'petshop-backend-persistence';
import type { PetshopRepo, SearchBackend } from 'petshop-backend-domain';
import { ProductSearchRepository } from 'petshop-backend-search';
import { elasticSearch } from 'petshop-backend-search/node';
import { describe, expect, it, vi } from 'vitest';
import { BACKEND, closeAfter, newStore, SEARCH, TODAY } from '../support/backends';
import { signedIn } from '../support/helpers';

/** The requests compared with the API over SQL. */
const PATHS = [
  '/products?q=zqxwv',
  '/products?q=racao&unit=1&sort=stock:desc',
  '/products/facets?q=racao',
  '/customers?q=silva&sort=name:asc',
  '/pets?q=labrador',
];

/** How long a write may take with the index down. */
const FAST_MS = 500;

describe.runIf((BACKEND === 'pglite' || BACKEND === 'pg') && SEARCH !== 'none')('the index down after the start', () => {
  it('writes answer at once, the lists read SQL, and the index is caught up when it answers again', async () => {
    const store = newStore();
    const inner = store.search!;
    const refusing = elasticSearch({ node: 'http://127.0.0.1:9' });
    const down = { on: false };
    let probes = 0;
    const side: SearchBackend = {
      engine: inner.engine,
      facts: inner.facts,
      open: (repo) => inner.open(repo),
      ready: (repo) => inner.ready(repo),
      changed: (repo, changes) => (down.on ? refusing.changed(repo, changes) : inner.changed(repo, changes)),
      rebuild: (repo) => inner.rebuild(repo),
      probe: async () => {
        probes++;
        if (down.on) await refusing.probe();
        else await inner.probe?.();
      },
    };
    const options = { database: store.database, today: () => TODAY, now: () => `${TODAY}T11:30`, config: { latencyMin: 0, latencyMax: 0 } };
    const api = createPersistenceApi({ ...options, search: side, searchRetry: { firstMs: 100, maxMs: 400 }, searchOutbox: { sweepMs: 100 } });
    const sqlApi = createPersistenceApi(options);
    closeAfter(api.backend);
    const [client, sql] = [await signedIn(api), await signedIn(sqlApi)];
    const repo = (): PetshopRepo => api.backend.open({ locale: 'pt-BR', today: () => TODAY, now: () => `${TODAY}T11:30`, user: null });
    const outbox = async () => Number((await api.backend.executor.query(`SELECT count(*) AS n FROM search_outbox`, [])).rows[0]!['n']);
    const timed = async (work: () => Promise<unknown>) => {
      const started = performance.now();
      await work();
      return performance.now() - started;
    };
    expect(api.backend.demo.search()?.state).toBe('ready');

    // the index goes down: the first write finds it out (at once), the next ones do not wait for it
    down.on = true;
    const first = await timed(() => client.json('PUT', '/products/1', { name: 'Zqxwv down one' }));
    expect(api.backend.demo.search()?.state).toBe('down');
    const second = await timed(() => client.json('PUT', '/products/2', { name: 'Zqxwv down two' }));
    expect(first, `the first write with the index down took ${Math.round(first)} ms`).toBeLessThan(FAST_MS);
    expect(second, `a write with the index down took ${Math.round(second)} ms`).toBeLessThan(FAST_MS);
    expect(await outbox()).toBeGreaterThan(0);

    // meanwhile the lists answer over SQL: the same answers, the writes included
    expect(repo().productList).not.toBeInstanceOf(ProductSearchRepository);
    expect((await client.json('GET', '/_demo/state')).search.state).toBe('down');
    for (const path of PATHS) expect(await client.json('GET', path), `down: ${path}`).toEqual(await sql.json('GET', path));
    expect((await client.json('GET', '/products?q=zqxwv')).total).toBe(2);

    // the sweeper probes; still down, nothing changes
    const seen = probes;
    await vi.waitFor(() => expect(probes).toBeGreaterThanOrEqual(seen + 2), { timeout: 15_000, interval: 20 });
    expect(api.backend.demo.search()?.state).toBe('down');

    // the index answers again: ready, the rows indexed, the lists read the index
    down.on = false;
    await vi.waitFor(async () => expect(await outbox()).toBe(0), { timeout: 15_000, interval: 20 });
    expect(api.backend.demo.search()?.state).toBe('ready');
    expect(repo().productList).toBeInstanceOf(ProductSearchRepository);
    for (const path of PATHS) expect(await client.json('GET', path), `up: ${path}`).toEqual(await sql.json('GET', path));
    expect((await client.json('GET', '/products?q=zqxwv')).total).toBe(2);

    // and a write is read back from the index after its own commit again
    await client.json('PUT', '/products/3', { name: 'Zqxwv up three' });
    expect(await outbox()).toBe(0);
    expect((await client.json('GET', '/products?q=zqxwv')).total).toBe(3);
  });
});
