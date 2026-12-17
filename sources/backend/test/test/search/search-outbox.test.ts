/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The search side's transactional outbox (`search_outbox`): the keys a write touches are rows written in its own
 * transaction, indexed after the commit and deleted. A failing index write leaves them (the attempt counted), a later
 * attempt (the backoff's retry) indexes them; a rolled-back transaction leaves none; a restart — a new backend over the
 * same database — indexes what an earlier one left. On every engine of the run (Orama, Elasticsearch).
 */
import { createPersistenceApi, type PersistenceBackend } from 'petshop-backend-persistence';
import type { PetshopRepo, SearchBackend } from 'petshop-backend-domain';
import { describe, expect, it, vi } from 'vitest';
import { BACKEND, newStore, SEARCH, TODAY, type Store } from '../support/backends';
import { signedIn } from '../support/helpers';

const CONFIG = { latencyMin: 0, latencyMax: 0 };

/** The store's search side, whose index writes after a commit fail while `failing`. */
function failing(store: Store): { side: SearchBackend; failing: { on: boolean }; attempts: () => number } {
  const inner = store.search!;
  const state = { on: true };
  let attempts = 0;
  const side: SearchBackend = {
    engine: inner.engine,
    facts: inner.facts,
    open: (repo) => inner.open(repo),
    ready: (repo) => inner.ready(repo),
    changed: async (repo, changes) => {
      attempts++;
      if (state.on) throw new Error('the index is not reachable (test)');
      return inner.changed(repo, changes);
    },
    rebuild: (repo) => inner.rebuild(repo),
  };
  return { side, failing: state, attempts: () => attempts };
}

/** The outbox's rows: how many, and the most attempts of one. */
async function outboxOf(backend: PersistenceBackend): Promise<{ rows: number; attempts: number }> {
  const { rows } = await backend.executor.query(`SELECT count(*) AS n, coalesce(max(attempts), 0) AS a FROM search_outbox`, []);
  return { rows: Number(rows[0]!['n']), attempts: Number(rows[0]!['a']) };
}

function apiOver(store: Store, search: SearchBackend, firstMs: number) {
  return createPersistenceApi({
    database: store.database,
    search,
    searchRetry: { firstMs, maxMs: firstMs * 4 },
    today: () => TODAY,
    now: () => `${TODAY}T11:30`,
    config: CONFIG,
  });
}

describe.runIf((BACKEND === 'pglite' || BACKEND === 'pg') && SEARCH !== 'none')('the search outbox', () => {
  it('a failing index write leaves the rows; a later attempt indexes them', async () => {
    const store = newStore();
    const { side, failing: down, attempts } = failing(store);
    const api = apiOver(store, side, 100);
    const client = await signedIn(api);
    expect(await outboxOf(api.backend)).toEqual({ rows: 0, attempts: 0 });

    // the write commits; its keys stay in the outbox, the index has not seen it
    await client.json('PUT', '/products/1', { name: 'Zqxwv outbox' });
    expect(attempts()).toBe(1);
    const left = await outboxOf(api.backend);
    expect(left.rows).toBeGreaterThan(0);
    expect(left.attempts).toBe(1);
    expect((await client.json('GET', '/products?q=zqxwv')).total).toBe(0);

    // the retry (the backoff's) indexes them once the index answers, and deletes the rows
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
