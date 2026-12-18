/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The outage's edges, over the run's search side (Orama or Elasticsearch) with failures put in front of it:
 *
 * - a list read that meets the index out of reach (twice: a read and its retry) marks the side `down`, and the very
 *   request answers 200 with SQL's answer (its action run again over SQL);
 * - a cluster that hangs (a drain that never answers): the write answers within the commit's budget (`waitMs`), the
 *   side is `degraded` and the lists read SQL; once the hang ends, everything is indexed and the lists read the index;
 * - a real client against a socket that never answers: the same budget, then its timeout marks the side `down` (not
 *   retried: it waited already);
 * - one passing error (a read's, a drain's) is retried and changes nothing; two in a row mark the side `down`.
 */
import { createPersistenceApi } from 'petshop-backend-persistence';
import type { PetshopRepo, SearchBackend, SearchReaders } from 'petshop-backend-domain';
import { createServer, type AddressInfo, type Socket } from 'node:net';
import { ProductSearchRepository } from 'petshop-backend-search';
import { elasticSearch } from 'petshop-backend-search/node';
import { describe, expect, it, vi } from 'vitest';
import { OfflineException } from 'wdc-persistence-domain';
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

/** How long a commit waits for its drain (the backend's default). */
const WAIT_MS = 500;

/** What a write may take beyond the budget (the request's own work, on a shared machine). */
const MARGIN_MS = 1_000;

/** A refused connection, as the Elasticsearch executor translates it. */
const refused = () => new OfflineException(Object.assign(new Error('connect ECONNREFUSED'), { name: 'ConnectionError' }));

/**
 * The faults put in front of the side: reads and drains that fail (a count each), a drain that hangs, the drains'
 * writes and the probe sent to another side.
 */
interface Faults {
  reads: number;
  drains: number;
  hang: Promise<void> | undefined;
  through: SearchBackend['changed'] | undefined;
  probe: (() => Promise<void>) | undefined;
}

/** A reader whose asynchronous answers fail while `faults.reads` lasts (each failure counts one down). */
function failing<T extends object>(reader: T, faults: Faults): T {
  return new Proxy(reader, {
    get(target, name, receiver) {
      const value = Reflect.get(target, name, receiver) as unknown;
      if (typeof value !== 'function' || name === 'constructor') return value;
      return (...args: unknown[]) => {
        const answer = (value as (...a: unknown[]) => unknown).apply(target, args);
        if (!(answer instanceof Promise) || faults.reads <= 0) return answer;
        faults.reads--;
        answer.catch(() => undefined);
        return Promise.reject(refused());
      };
    },
  });
}

/** The run's side with the faults in front of it. */
function faulty(inner: SearchBackend, faults: Faults): SearchBackend {
  return {
    engine: inner.engine,
    facts: inner.facts,
    open: (repo): SearchReaders => {
      const readers = inner.open(repo);
      return {
        productList: failing(readers.productList, faults),
        customerList: failing(readers.customerList, faults),
        petList: failing(readers.petList, faults),
        ...(readers.analytics && { analytics: failing(readers.analytics, faults) }),
      };
    },
    ready: (repo) => inner.ready(repo),
    rebuild: (repo) => inner.rebuild(repo),
    changed: async (repo, changes) => {
      if (faults.drains > 0) {
        faults.drains--;
        throw refused();
      }
      await faults.hang;
      await (faults.through ?? inner.changed.bind(inner))(repo, changes);
    },
    probe: async () => (faults.probe ? faults.probe() : inner.probe?.()),
  };
}

/** An API over a new store with the faulty side, an API over SQL beside it, and what the tests look at. */
async function setUp() {
  const store = newStore();
  const faults: Faults = { reads: 0, drains: 0, hang: undefined, through: undefined, probe: undefined };
  const options = { database: store.database, today: () => TODAY, now: () => `${TODAY}T11:30`, config: { latencyMin: 0, latencyMax: 0 } };
  const api = createPersistenceApi({
    ...options,
    search: faulty(store.search!, faults),
    searchRetry: { firstMs: 100, maxMs: 400 },
    searchOutbox: { sweepMs: 100 },
  });
  const sqlApi = createPersistenceApi(options);
  closeAfter(api.backend);
  const [client, sql] = [await signedIn(api), await signedIn(sqlApi)];
  const repo = (): PetshopRepo => api.backend.open({ locale: 'pt-BR', today: () => TODAY, now: () => `${TODAY}T11:30`, user: null });
  const state = () => api.backend.demo.search()?.state;
  const outbox = async () => Number((await api.backend.executor.query(`SELECT count(*) AS n FROM search_outbox`, [])).rows[0]!['n']);
  const timed = async <T>(work: () => Promise<T>): Promise<[T, number]> => {
    const started = performance.now();
    const answer = await work();
    return [answer, performance.now() - started];
  };
  const same = async (label: string) => {
    for (const path of PATHS) expect(await client.json('GET', path), `${label}: ${path}`).toEqual(await sql.json('GET', path));
  };
  /** Back to `ready` (the sweeper's probe), the outbox drained, the lists over the index. */
  const recovered = async () => {
    await vi.waitFor(async () => expect([state(), await outbox()]).toEqual(['ready', 0]), { timeout: 15_000, interval: 20 });
    expect(repo().productList).toBeInstanceOf(ProductSearchRepository);
  };
  expect(state()).toBe('ready');
  return { faults, client, sql, repo, state, outbox, timed, same, recovered };
}

describe.runIf((BACKEND === 'pglite' || BACKEND === 'pg') && SEARCH !== 'none')('the outage of the index', () => {
  it('a list read that meets the index down answers in the same request, over SQL', async () => {
    const { faults, client, sql, repo, state, timed, same, recovered } = await setUp();

    // the index fails from now on (the read and its retry): the request answers 200, with SQL's answer
    for (const path of ['/products?q=racao&unit=1&sort=stock:desc', '/pets?q=labrador', '/customers?q=silva&sort=name:asc']) {
      // the probe refused too, so the side stays down while it is looked at
      [faults.reads, faults.probe] = [2, () => Promise.reject(refused())];
      const [answer, ms] = await timed(() => client.json('GET', path));
      console.info(`[outage] ${path} meeting the index down: ${Math.round(ms)} ms`);
      expect(faults.reads).toBe(0);
      expect(state()).toBe('down');
      expect(answer).toEqual(await sql.json('GET', path));
      expect(repo().productList).not.toBeInstanceOf(ProductSearchRepository);
      await same('down');
      faults.probe = undefined;
      await recovered();
    }
  });

  it('a cluster that hangs holds a write no longer than the budget; the index catches up when it answers', async () => {
    const { faults, client, repo, state, outbox, timed, same, recovered } = await setUp();
    let release!: () => void;
    faults.hang = new Promise((resolve) => (release = resolve));

    // the drain hangs: the write answers past the budget, the side degraded, the lists over SQL with the write
    const [, first] = await timed(() => client.json('PUT', '/products/1', { name: 'Zqxwv hung one' }));
    console.info(`[outage] a write against a hung cluster: ${Math.round(first)} ms`);
    expect(first).toBeGreaterThanOrEqual(WAIT_MS - 5);
    expect(first, `the write took ${Math.round(first)} ms`).toBeLessThan(WAIT_MS + MARGIN_MS);
    expect(state()).toBe('degraded');
    expect((await client.json('GET', '/_demo/state')).search.state).toBe('degraded');
    expect(repo().productList).not.toBeInstanceOf(ProductSearchRepository);
    // a write while degraded does not wait
    const [, second] = await timed(() => client.json('PUT', '/products/2', { name: 'Zqxwv hung two' }));
    expect(second, `a write while degraded took ${Math.round(second)} ms`).toBeLessThan(WAIT_MS);
    expect(await outbox()).toBeGreaterThan(0);
    await same('hung');
    expect((await client.json('GET', '/products?q=zqxwv')).total).toBe(2);

    // the hang ends: everything indexed, the lists over the index again
    faults.hang = undefined;
    release();
    await recovered();
    await same('caught up');
    expect((await client.json('GET', '/products?q=zqxwv')).total).toBe(2);
    await client.json('PUT', '/products/3', { name: 'Zqxwv up three' });
    expect([state(), await outbox()]).toEqual(['ready', 0]);
    expect((await client.json('GET', '/products?q=zqxwv')).total).toBe(3);
  });

  it('a socket that never answers: the write answers within the budget, the timeout marks the side down at once', async () => {
    // a cluster that accepts the connection and never answers, behind a client of the run's engine
    const sockets = new Set<Socket>();
    const hung = createServer((socket) => sockets.add(socket));
    await new Promise<void>((resolve) => hung.listen(0, '127.0.0.1', resolve));
    const { port } = hung.address() as AddressInfo;
    const silent = elasticSearch({ node: `http://127.0.0.1:${port}`, requestTimeoutMs: 3_000 });
    try {
      const { faults, client, state, timed, same, recovered } = await setUp();
      let calls = 0;
      faults.through = (repo, changes) => {
        calls++;
        return silent.changed(repo, changes);
      };
      faults.probe = () => silent.probe();
      const [, ms] = await timed(() => client.json('PUT', '/products/1', { name: 'Zqxwv silent one' }));
      console.info(`[outage] a write against a socket that never answers: ${Math.round(ms)} ms`);
      expect(ms, `the write took ${Math.round(ms)} ms`).toBeLessThan(WAIT_MS + MARGIN_MS);
      expect(state()).toBe('degraded');
      // the request's timeout (3 s here) fails the drain: not retried (it waited already), the side down
      await vi.waitFor(() => expect(state()).toBe('down'), { timeout: 10_000, interval: 20 });
      expect(calls).toBe(1);
      await same('down');
      [faults.through, faults.probe] = [undefined, undefined];
      await recovered();
      expect((await client.json('GET', '/products?q=zqxwv')).total).toBe(1);
    } finally {
      for (const socket of sockets) socket.destroy();
      await new Promise((resolve) => hung.close(resolve));
    }
  });

  it('one passing error changes nothing; two in a row mark the side down', async () => {
    const { faults, client, sql, repo, state, outbox, same, recovered } = await setUp();

    // a read: once, retried, answered by the index
    faults.reads = 1;
    expect(await client.json('GET', '/products?q=racao')).toEqual(await sql.json('GET', '/products?q=racao'));
    expect([faults.reads, state()]).toEqual([0, 'ready']);
    expect(repo().productList).toBeInstanceOf(ProductSearchRepository);

    // a drain: once, retried, indexed after its own commit
    faults.drains = 1;
    await client.json('PUT', '/products/1', { name: 'Zqxwv passing one' });
    expect([faults.drains, state(), await outbox()]).toEqual([0, 'ready', 0]);
    expect((await client.json('GET', '/products?q=zqxwv')).total).toBe(1);

    // a drain: twice in a row, down; the write saved and read back over SQL
    [faults.drains, faults.probe] = [2, () => Promise.reject(refused())];
    await client.json('PUT', '/products/2', { name: 'Zqxwv passing two' });
    expect([faults.drains, state()]).toEqual([0, 'down']);
    expect((await client.json('GET', '/products?q=zqxwv')).total).toBe(2);
    await same('down');
    faults.probe = undefined;
    await recovered();
    expect((await client.json('GET', '/products?q=zqxwv')).total).toBe(2);
  });
});
