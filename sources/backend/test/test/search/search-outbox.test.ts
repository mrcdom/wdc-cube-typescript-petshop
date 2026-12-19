/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The search side's transactional outbox (`search_outbox`): the keys a write touches are rows written in its own
 * transaction, indexed after the commit and deleted. A failing index write leaves them (the attempt counted), a later
 * attempt (the sweeper's, after the backoff) indexes them; a rolled-back transaction leaves none; a restart — a new backend over the
 * same database — indexes what an earlier one left. On every engine of the run (Orama, Elasticsearch).
 *
 * On PostgreSQL, two backends over one database (two servers): the rows each drain claims are its own (`claimed_until`,
 * `FOR UPDATE SKIP LOCKED`), so rows drained by both side by side are indexed once, and a request whose rows the other
 * claimed still reads its own write; a failure of one is retried by the other's sweeper.
 */
import { createPersistenceApi, type PersistenceBackend } from 'petshop-backend-persistence';
import type { PetshopRepo, SearchBackend, SearchChanges } from 'petshop-backend-domain';
import { describe, expect, it, vi } from 'vitest';
import { BACKEND, closeAfter, newStore, SEARCH, TODAY, type Store } from '../support/backends';
import { signedIn } from '../support/helpers';

const CONFIG = { latencyMin: 0, latencyMax: 0 };

/** The store's search side, whose index writes after a commit fail while `failing`; when each attempt came (`at`). */
function failing(store: Store): { side: SearchBackend; failing: { on: boolean }; attempts: () => number; at: number[] } {
  const inner = store.search!;
  const state = { on: true };
  const at: number[] = [];
  let attempts = 0;
  const side: SearchBackend = {
    engine: inner.engine,
    facts: inner.facts,
    open: (repo) => inner.open(repo),
    ready: (repo) => inner.ready(repo),
    changed: async (repo, changes) => {
      attempts++;
      at.push(Date.now());
      if (state.on) throw new Error('the index is not reachable (test)');
      return inner.changed(repo, changes);
    },
    rebuild: (repo) => inner.rebuild(repo),
  };
  return { side, failing: state, attempts: () => attempts, at };
}

/** The outbox's rows: how many, and the most attempts of one. */
async function outboxOf(backend: PersistenceBackend): Promise<{ rows: number; attempts: number }> {
  const { rows } = await backend.executor.query(`SELECT count(*) AS n, coalesce(max(attempts), 0) AS a FROM search_outbox`, []);
  return { rows: Number(rows[0]!['n']), attempts: Number(rows[0]!['a']) };
}

function apiOver(store: Store, search: SearchBackend, firstMs: number, searchOutbox?: { step?: number; sweepMs?: number }) {
  const api = createPersistenceApi({
    database: store.database,
    search,
    searchRetry: { firstMs, maxMs: firstMs * 4 },
    ...(searchOutbox && { searchOutbox }),
    today: () => TODAY,
    now: () => `${TODAY}T11:30`,
    config: CONFIG,
  });
  closeAfter(api.backend);
  return api;
}

/** The store's search side as one backend sees it: the product keys it indexed, each step a little slow; failing while `failing`. */
function counted(store: Store): { side: SearchBackend; products: number[]; failing: { on: boolean } } {
  const inner = store.search!;
  const products: number[] = [];
  const failing = { on: false };
  const side: SearchBackend = {
    engine: inner.engine,
    facts: inner.facts,
    open: (repo) => inner.open(repo),
    ready: (repo) => inner.ready(repo),
    changed: async (repo, changes: SearchChanges) => {
      if (failing.on) throw new Error('the index is not reachable (test)');
      // a step that takes a while: the other backend's drains run meanwhile
      await new Promise((resolve) => setTimeout(resolve, 15));
      products.push(...(changes.get('products') ?? []));
      return inner.changed(repo, changes);
    },
    rebuild: (repo) => inner.rebuild(repo),
  };
  return { side, products, failing };
}

/** How many times each key was indexed, of the keys indexed more than once. */
function twice(keys: readonly number[]): number[] {
  const seen = new Map<number, number>();
  for (const key of keys) seen.set(key, (seen.get(key) ?? 0) + 1);
  return [...seen].filter(([, n]) => n > 1).map(([key]) => key);
}

describe.runIf((BACKEND === 'pglite' || BACKEND === 'pg') && SEARCH !== 'none')('the search outbox', () => {
  it('a failing index write leaves the rows; a later attempt indexes them', async () => {
    const store = newStore();
    const { side, failing: down, attempts } = failing(store);
    const api = apiOver(store, side, 100, { sweepMs: 100 });
    const client = await signedIn(api);
    expect(await outboxOf(api.backend)).toEqual({ rows: 0, attempts: 0 });

    // the write commits; its keys stay in the outbox, the index has not seen it
    await client.json('PUT', '/products/1', { name: 'Zqxwv outbox' });
    expect(attempts()).toBe(1);
    const left = await outboxOf(api.backend);
    expect(left.rows).toBeGreaterThan(0);
    expect(left.attempts).toBe(1);
    expect((await client.json('GET', '/products?q=zqxwv')).total).toBe(0);

    // the retry (the sweeper's, once the backoff has passed) indexes them once the index answers, and deletes the rows
    down.on = false;
    await vi.waitFor(async () => expect(await outboxOf(api.backend)).toEqual({ rows: 0, attempts: 0 }), { timeout: 15_000, interval: 50 });
    const found = await client.json('GET', '/products?q=zqxwv');
    expect(found.total).toBe(1);
    expect(found.items[0].name).toBe('Zqxwv outbox');

    // from then on a write is indexed after its own commit
    await client.json('PUT', '/products/2', { name: 'Zqxwv next' });
    expect(await outboxOf(api.backend)).toEqual({ rows: 0, attempts: 0 });
    expect((await client.json('GET', '/products?q=zqxwv')).total).toBe(2);
  });

  it('the process that failed sweeps the rows again only one sweep past their backoff: the others first', async () => {
    const store = newStore();
    const { side, at } = failing(store);
    // the backoff a multiple of the sweep (as on the server: 5 s, and 10 s, 20 s... 60 s): without the pause, this
    // process's own sweeper ticks as the rows fall due and takes them back before any other process's
    const api = apiOver(store, side, 300, { sweepMs: 100 });
    const client = await signedIn(api);
    await client.json('PUT', '/products/1', { name: 'Zqxwv again' });
    expect(at).toHaveLength(1);
    await vi.waitFor(() => expect(at.length).toBeGreaterThanOrEqual(2), { timeout: 15_000, interval: 20 });
    expect(at[1]! - at[0]!, 'the second attempt: past the backoff (300 ms) and one sweep (100 ms)').toBeGreaterThanOrEqual(400);
  });

  it('a rolled-back transaction leaves no row', async () => {
    const store = newStore();
    const { side, failing: down, attempts } = failing(store);
    down.on = false;
    const api = apiOver(store, side, 100);
    await api.server.ready();
    const repo: PetshopRepo = api.backend.open({ locale: 'pt-BR', today: () => TODAY, now: () => `${TODAY}T11:30`, user: null });
    await expect(
      repo.transactions.required(async () => {
        await repo.products.update({ id: 1, name: 'Zqxwv rolled back' });
        await repo.customers.update({ id: 1, name: 'Zqxwv rolled back' });
        throw new Error('rolled back (test)');
      }),
    ).rejects.toThrow('rolled back (test)');
    expect(await outboxOf(api.backend)).toEqual({ rows: 0, attempts: 0 });
    expect(attempts()).toBe(0);
    const client = await signedIn(api);
    expect((await client.json('GET', '/products?q=zqxwv')).total).toBe(0);
  });

  it('a restart picks up the rows an earlier backend left', async () => {
    const store = newStore();
    // the first backend never gets to retry (an hour's backoff): it "stops" with rows left
    const first = failing(store);
    const before = apiOver(store, first.side, 3_600_000);
    const client = await signedIn(before);
    await client.json('PUT', '/customers/1', { name: 'Zqxwv Restarted' });
    expect((await outboxOf(before.backend)).rows).toBeGreaterThan(0);
    expect((await client.json('GET', '/customers?q=zqxwv')).total).toBe(0);

    // a new backend over the same database (and the same index): its start indexes them
    const after = apiOver(store, store.search!, 100);
    await after.server.ready();
    expect(await outboxOf(after.backend)).toEqual({ rows: 0, attempts: 0 });
    const again = await signedIn(after);
    const found = await again.json('GET', '/customers?q=zqxwv');
    expect(found.total).toBe(1);
    expect(found.items[0].name).toBe('Zqxwv Restarted');
  });
});

describe.runIf(BACKEND === 'pg' && SEARCH !== 'none')('the search outbox, two servers over one database', () => {
  it('rows drained by both side by side are indexed once; each request reads its own write', async () => {
    const store = newStore();
    const [a, b] = [counted(store), counted(store)];
    // small steps and frequent sweeps: both drain the same rows at the same time
    const apiA = apiOver(store, a.side, 100, { step: 25, sweepMs: 20 });
    const apiB = apiOver(store, b.side, 100, { step: 25, sweepMs: 20 });
    await Promise.all([apiA.server.ready(), apiB.server.ready()]);

    // rows left (by a process that stopped): both sweepers drain them
    const keys = Array.from({ length: 600 }, (_, i) => i + 1);
    await apiA.backend.executor.query(`INSERT INTO search_outbox (collection, key) SELECT 'products', unnest($1::text[])`, [keys.map(String)]);
    await vi.waitFor(async () => expect((await outboxOf(apiA.backend)).rows).toBe(0), { timeout: 30_000, interval: 50 });
    const swept = [...a.products, ...b.products];
    expect(twice(swept)).toEqual([]);
    expect(new Set(swept)).toEqual(new Set(keys));
    expect(a.products.length, 'the first backend drained some').toBeGreaterThan(0);
    expect(b.products.length, 'the second backend drained some').toBeGreaterThan(0);

    // writes through both side by side: each indexed once, and each request reads its own write (also when the other
    // backend's sweeper claimed its rows: it waits for them)
    a.products.length = 0;
    b.products.length = 0;
    const [clientA, clientB] = [await signedIn(apiA), await signedIn(apiB)];
    const ids = Array.from({ length: 20 }, (_, i) => 1001 + i);
    await Promise.all(
      ids.map(async (id, i) => {
        const client = i % 2 === 0 ? clientA : clientB;
        await client.json('PUT', `/products/${id}`, { name: `Zqxwv twin ${id}` });
        const found = await client.json('GET', `/products?q=${encodeURIComponent(`zqxwv twin ${id}`)}`);
        expect(found.total, `product ${id}`).toBe(1);
      }),
    );
    // a commit whose drain outran `waitMs` (a slow index write, a loaded machine) answered first, its request reading
    // SQL (the side `degraded`): its rows are indexed by the drain that goes on. Every row gone, every key was indexed
    await vi.waitFor(async () => expect((await outboxOf(apiA.backend)).rows).toBe(0), { timeout: 30_000, interval: 50 });
    const written = [...a.products, ...b.products];
    expect(twice(written)).toEqual([]);
    expect(new Set(written)).toEqual(new Set(ids));
    expect(await outboxOf(apiA.backend)).toEqual({ rows: 0, attempts: 0 });
  });

  it("a failure of one is retried by the other's sweeper", async () => {
    const store = newStore();
    const [a, b] = [counted(store), counted(store)];
    const apiA = apiOver(store, a.side, 100, { sweepMs: 100 });
    const apiB = apiOver(store, b.side, 100, { sweepMs: 100 });
    const [clientA, clientB] = [await signedIn(apiA), await signedIn(apiB)];

    // the first one's index writes fail (its own retries too): the second one's sweeper indexes its rows
    a.failing.on = true;
    await clientA.json('PUT', '/products/1', { name: 'Zqxwv first' });
    expect((await outboxOf(apiA.backend)).attempts).toBeGreaterThan(0);
    await vi.waitFor(async () => expect((await outboxOf(apiA.backend)).rows).toBe(0), { timeout: 15_000, interval: 50 });
    expect(b.products).toContain(1);
    expect(a.products).not.toContain(1);
    expect((await clientA.json('GET', '/products?q=zqxwv first')).total).toBe(1);
    expect((await clientB.json('GET', '/products?q=zqxwv first')).total).toBe(1);

    // and the other way round
    a.failing.on = false;
    b.failing.on = true;
    await clientB.json('PUT', '/products/2', { name: 'Zqxwv second' });
    expect((await outboxOf(apiB.backend)).attempts).toBeGreaterThan(0);
    await vi.waitFor(async () => expect((await outboxOf(apiB.backend)).rows).toBe(0), { timeout: 15_000, interval: 50 });
    expect(a.products).toContain(2);
    expect(b.products).not.toContain(2);
    expect((await clientA.json('GET', '/products?q=zqxwv second')).total).toBe(1);
    expect((await clientB.json('GET', '/products?q=zqxwv second')).total).toBe(1);
  });
});
