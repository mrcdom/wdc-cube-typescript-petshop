/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The pet shop API IN PROCESS for the customer and pet tests (batch A): the core router over the server's SQL
 * repositories on PGlite, as the self-contained build runs them in the browser (`petshop-backend-persistence`, one
 * session), serves the `HttpClient`'s `fetch`, with the generated database (real data, the same 404/409/422 rules) and
 * no latency. The database is the ready one the build ships (`buildPgliteImage`), made once per test file; each API is
 * a copy of it. Session storage has a test double on `globalThis` (O§8).
 */
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { buildPgliteImage, createPersistenceApi, PGLITE_IMAGE_OPTIONS, pgliteDatabase, type PetshopApi } from 'petshop-backend-persistence';
import { DEMO_PASSWORD, type Session } from 'petshop-frontend-presentation/domain';
import { HttpClient } from 'petshop-frontend-presentation/infra';
import { afterAll, vi } from 'vitest';
import { settle } from 'wdc-cube-test';
import { startPetshop, type Harness } from './harness';

/** Anchor date of the test database. */
export const TODAY = '2026-12-04';

const BASE = 'http://petshop.test/api';

/** In-memory storage (the `sessionStorage` that Node lacks). */
class MemoryStorage {
  readonly #items = new Map<string, string>();
  get length(): number {
    return this.#items.size;
  }
  clear(): void {
    this.#items.clear();
  }
  getItem(key: string): string | null {
    return this.#items.get(key) ?? null;
  }
  key(index: number): string | null {
    return [...this.#items.keys()][index] ?? null;
  }
  removeItem(key: string): void {
    this.#items.delete(key);
  }
  setItem(key: string, value: string): void {
    this.#items.set(key, String(value));
  }
}

/** The in-process API, with the call count per path (without the query). */
export interface InProcessApi {
  readonly api: PetshopApi;
  /** Calls made: `GET /customers`, `PUT /pets/12`... */
  readonly calls: string[];
  /** How many calls with this prefix (`GET /customers?`, `GET /customers/7/pets`). */
  count(prefix: string): number;
  /** Real sign-in on the API; returns the session (with the token already stored in the client). */
  signIn(login?: string): Promise<Session>;
}

let shared: PetshopApi | undefined;
/** Requests in flight on the in-process API. */
let inflight = 0;

const CONFIG = { latencyMin: 0, latencyMax: 0, failRate: 0 };

let template: Promise<Blob> | undefined;
const opened: Promise<PGlite>[] = [];
afterAll(async () => {
  await Promise.all(opened.splice(0).map(async (db) => (await db).close()));
});

/** A copy of the ready database (made once per test file), as a PGlite session ready when the copy is. */
function newDatabase() {
  template ??= (async () => {
    const db = await PGlite.create({ ...PGLITE_IMAGE_OPTIONS, extensions: { pg_trgm } });
    await buildPgliteImage(db, { today: () => TODAY, config: CONFIG });
    const dump = await db.dumpDataDir('none');
    await db.close();
    return dump;
  })();
  const db = template.then((dump) => PGlite.create({ loadDataDir: dump, extensions: { pg_trgm } }));
  opened.push(db);
  return pgliteDatabase({ query: async <R>(sql: string, params?: unknown[]) => (await db).query<R>(sql, params) });
}

/**
 * Wires `fetch` to the in-process API. With `fresh`, a new database (for tests that change data);
 * without it, the file's shared database.
 */
export function useInProcessApi(fresh = false): InProcessApi {
  const options = { today: () => TODAY, now: () => `${TODAY}T11:30`, config: CONFIG };
  const api = fresh || !shared ? createPersistenceApi({ database: newDatabase(), ...options }) : shared;
  if (!fresh) shared = api;
  const calls: string[] = [];
  vi.stubGlobal('sessionStorage', new MemoryStorage());
  vi.stubGlobal('localStorage', new MemoryStorage());
  vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const request = input instanceof Request ? input : new Request(String(input), init);
    const url = new URL(request.url);
    calls.push(`${request.method} ${url.pathname.replace(/^\/api/, '')}${url.search ? '?' : ''}`);
    inflight++;
    try {
      return await api.handle(request);
    } finally {
      inflight--;
    }
  });
  HttpClient.INSTANCE.baseUrl = BASE;
  return {
    api,
    calls,
    count: (prefix) => calls.filter((call) => call.startsWith(prefix)).length,
    async signIn(login = 'ana') {
      const response = await api.handle(
        new Request(`${BASE}/session`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ login, password: DEMO_PASSWORD }),
        }),
      );
      const session = (await response.json()) as Session;
      HttpClient.INSTANCE.token = session.token;
      return session;
    },
  };
}

/** Starts the pet shop at the address, with the in-process API and the given user already signed in. */
export async function startWithApi(location: string, server: InProcessApi, login = 'ana'): Promise<Harness> {
  const session = await server.signIn(login);
  const h = await startPetshop(location, { session });
  await drain(h);
  return h;
}

/**
 * Drains the updates until the condition holds: the in-process API responses arrive in a few
 * turns of the event loop (no `sleep`: each turn is a `settle`). Fails if it does not happen.
 */
export async function settleUntil(h: Harness, condition: () => boolean, rounds = 60): Promise<void> {
  for (let round = 0; round < rounds; round++) {
    await h.settle();
    if (condition()) {
      await h.settle();
      return;
    }
  }
  throw new Error('The condition did not happen after several turns.');
}

/**
 * Drains until the in-process network settles (no request in flight for two turns in a row): the
 * responses arrive and take their turn.
 */
export async function drain(h: Harness, rounds = 400): Promise<void> {
  let quiet = 0;
  for (let round = 0; round < rounds && quiet < 3; round++) {
    await h.settle();
    quiet = inflight === 0 ? quiet + 1 : 0;
  }
  await settle();
}

/** A valid CPF from 9 digits. */
export function cpfFrom(base: string): string {
  const digits = base.split('').map(Number);
  const dv = (list: number[]) => {
    const sum = list.reduce((acc, d, i) => acc + d * (list.length + 1 - i), 0);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  const d1 = dv(digits);
  const d2 = dv([...digits, d1]);
  return `${base}${d1}${d2}`;
}
