/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The Nest server with its index down at the start: the search side over an Elasticsearch address that refuses
 * (`http://127.0.0.1:9`, a client with its defaults), then the run's own (Orama or Elasticsearch) once it "comes back".
 * The server starts anyway, and quickly: the probe of the start fails at once, not after the client's own retries
 * (about 8 s with its defaults), so the start takes little more than one without a search side;
 * meanwhile the lists answer over SQL (the same answers as an API without a search side) and a write's keys wait in
 * the outbox; the build is retried in the background with a backoff, and once it answers the repos read the index,
 * which holds the write made while it was down.
 */
import { createPersistenceApi } from 'petshop-backend-persistence';
import type { PetshopRepo, SearchBackend } from 'petshop-backend-domain';
import { ProductSearchRepository } from 'petshop-backend-search';
import { elasticSearch } from 'petshop-backend-search/node';
import { describe, expect, it, vi } from 'vitest';
import { BACKEND, nestOn, newStore, SEARCH, TODAY } from '../support/backends';
import { signedIn } from '../support/helpers';

/** The requests compared with the API over SQL. */
const PATHS = ['/products?q=racao&unit=1&sort=stock:desc', '/products/facets?q=racao', '/customers?q=silva&sort=name:asc', '/pets?q=labrador'];

describe.runIf((BACKEND === 'pglite' || BACKEND === 'pg') && SEARCH !== 'none')('the server with its index down at the start', () => {
  it('starts, answers over SQL, retries the build and then reads the index', async () => {
    const store = newStore();
    const inner = store.search!;
    // nothing listens on port 9: every request is refused (the client with its defaults retries each one itself)
    const refusing = elasticSearch({ node: 'http://127.0.0.1:9' });
    const down = { on: true };
    let attempts = 0;
    const side: SearchBackend = {
      engine: inner.engine,
      facts: inner.facts,
      open: (repo) => inner.open(repo),
      ready: (repo) => {
        attempts++;
        return down.on ? refusing.ready(repo) : inner.ready(repo);
      },
      changed: (repo, changes) => (down.on ? refusing.changed(repo, changes) : inner.changed(repo, changes)),
      rebuild: (repo) => {
        attempts++;
        return down.on ? refusing.rebuild(repo) : inner.rebuild(repo);
      },
    };
    const sqlApi = createPersistenceApi({
      database: store.database,
      today: () => TODAY,
      now: () => `${TODAY}T11:30`,
      config: { latencyMin: 0, latencyMax: 0 },
    });
    const sql = await signedIn(sqlApi);
    // the database ready, a start without a search side, then one with the index down: its probe fails at once
    let started = performance.now();
    await nestOn(store);
    const plain = performance.now() - started;
    started = performance.now();
    const { api, backend } = await nestOn(store, { search: side, searchRetry: { firstMs: 100, maxMs: 400 } });
    const whileDown = performance.now() - started;
    expect(whileDown - plain, `the start with the index down took ${Math.round(whileDown)} ms, ${Math.round(plain)} ms without a search side`).toBeLessThan(
      2_000,
    );
    const repo = (): PetshopRepo => backend.open({ locale: 'pt-BR', today: () => TODAY, now: () => `${TODAY}T11:30`, user: null });

    // started: the search side failed, SQL answers
    const client = await signedIn(api);
    expect((await client.json('GET', '/_demo/state')).search).toMatchObject({ engine: inner.engine });
    expect(backend.demo.search()?.state).not.toBe('ready');
    expect(repo().productList).not.toBeInstanceOf(ProductSearchRepository);
    for (const path of PATHS) expect(await client.json('GET', path), `down: ${path}`).toEqual(await sql.json('GET', path));

    // a write while down: its keys wait in the outbox
    await client.json('PUT', '/products/1', { name: 'Zqxwv while down' });
    const { rows } = await backend.executor.query(`SELECT count(*) AS n FROM search_outbox`, []);
    expect(Number(rows[0]!['n'])).toBeGreaterThan(0);

    // retried with a backoff; once the index answers, it is built and the outbox drained
    await vi.waitFor(() => expect(attempts).toBeGreaterThanOrEqual(3), { timeout: 15_000, interval: 50 });
    expect(backend.demo.search()?.state).not.toBe('ready');
    down.on = false;
    await vi.waitFor(async () => expect((await client.json('GET', '/_demo/state')).search.state).toBe('ready'), { timeout: 15_000, interval: 50 });
    expect(repo().productList).toBeInstanceOf(ProductSearchRepository);
    const after = await backend.executor.query(`SELECT count(*) AS n FROM search_outbox`, []);
    expect(Number(after.rows[0]!['n'])).toBe(0);
    const found = await client.json('GET', '/products?q=zqxwv');
    expect(found.total).toBe(1);
    expect(found).toEqual(await sql.json('GET', '/products?q=zqxwv'));
    for (const path of PATHS) expect(await client.json('GET', path), `up: ${path}`).toEqual(await sql.json('GET', path));
  });
});
