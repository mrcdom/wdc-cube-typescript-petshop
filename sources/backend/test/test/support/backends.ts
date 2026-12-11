/*
 * Os backends da suíte: a mesma suíte roda sobre cada um (o projeto do Vitest escolhe por `PETSHOP_BACKEND`).
 *
 * - `memory`: o `MemoryBackend` sobre um diário em memória (`MemoryJournal`).
 * - `pglite`: o `SqlBackend` sobre um PGlite. A semente é carregada uma vez por arquivo de teste num banco modelo;
 *   cada base nova é uma cópia dele (`dumpDataDir` → `loadDataDir`).
 * - `pg`: o `SqlBackend` sobre um PostgreSQL real (`PETSHOP_PG_URL`). O modelo é um banco semeado uma vez por
 *   arquivo; cada base nova é um `CREATE DATABASE ... TEMPLATE` dele.
 *
 * - `nest-pglite` / `nest-pg`: as mesmas bases SQL, mas a API é o aplicativo NestJS (`petshop-backend-nest`) em
 *   processo, escutando numa porta livre; `handle(Request)` repassa o pedido por HTTP de verdade (`fetch`).
 *
 * A "base" (`Store`) é o que sobrevive entre instâncias da API: o diário na memória, o banco no SQL. Duas APIs sobre
 * a mesma base simulam o F5 (ou o worker / o servidor reiniciado). As bases criadas num teste são fechadas (e, no
 * PostgreSQL, apagadas) depois dele.
 */
import { PGlite } from '@electric-sql/pglite';
import pg from 'pg';
import type { PetshopBackend } from 'petshop-backend-domain';
import type { PetshopApi, ServerOptions } from 'petshop-backend-resources';
import { createMemoryApi, MemoryBackend, MemoryJournal } from 'petshop-backend-memory';
import { createSqlApi, SqlBackend } from 'petshop-backend-sql';
import { afterAll, afterEach, expect } from 'vitest';
import type { Connection, ConnectionPool } from 'wdc-framework-persistence';
import { PgConnectionPool } from 'wdc-framework-persistence/pg';
import { PglitePool } from './pglite-pool';
import { createPetshopApp } from 'petshop-backend-nest';
import type { AddressInfo } from 'node:net';
import type { Server as HttpServer } from 'node:http';

/** Data-âncora dos testes. */
export const TODAY = '2026-12-04';

/** O backend desta rodada. */
export const BACKEND = (process.env['PETSHOP_BACKEND'] ?? 'memory') as 'memory' | 'pglite' | 'pg' | 'nest-pglite' | 'nest-pg';

/** Configuração da demo nos testes: sem latência. */
const CONFIG = { latencyMin: 0, latencyMax: 0 };

/** Uma base: o diário (memória) ou o banco (SQL). */
export type Store = MemoryJournal | SqlStore;

/** Um banco SQL de teste: o pool fica pronto quando a cópia do modelo termina. */
export class SqlStore {
  readonly pool: ConnectionPool;
  constructor(readonly ready: Promise<ConnectionPool>) {
    this.pool = { acquire: async (): Promise<Connection> => (await ready).acquire() };
  }
}

const cleanups: (() => Promise<void>)[] = [];
afterEach(async () => {
  const pending = cleanups.splice(0);
  await Promise.all(pending.map((cleanup) => cleanup().catch(() => undefined)));
});

// :: Consultas concorrentes na mesma conexão

/**
 * O `pg` avisa (e deixa de aceitar no pg 9) uma consulta pedida a um cliente que já tem outra na fila: a mesma
 * condição do aviso (`_queryQueue.length > 0` fora do modo pipeline), conferida em toda consulta, e não só na
 * primeira do processo (o aviso do Node sai uma vez). Cada teste sobre o PostgreSQL falha se alguma aconteceu.
 */
const concurrent: string[] = [];
const clientProto = pg.Client.prototype as unknown as { query: (...args: unknown[]) => unknown };
const originalQuery = clientProto.query;
clientProto.query = function (this: { _queryQueue?: unknown[]; pipeline?: boolean }, ...args: unknown[]) {
  if ((this._queryQueue?.length ?? 0) > 0 && !this.pipeline)
    concurrent.push(String(typeof args[0] === 'string' ? args[0] : (args[0] as { text?: string })?.text).slice(0, 120));
  return originalQuery.apply(this, args);
};
process.on('warning', (warning) => {
  if (warning.message.includes('already executing a query')) concurrent.push(warning.message);
});
afterEach(() => {
  const found = concurrent.splice(0);
  expect(found, 'consultas concorrentes na mesma conexão do pg').toEqual([]);
});

// :: PGlite

let pgliteTemplate: Promise<File | Blob> | undefined;

/** O banco modelo do PGlite: migrado e semeado (uma vez por arquivo de teste). */
function pgliteModel(): Promise<File | Blob> {
  pgliteTemplate ??= (async () => {
    const db = await PGlite.create();
    await new SqlBackend({ pool: new PglitePool(db), today: () => TODAY, config: CONFIG }).ready();
    const dump = await db.dumpDataDir('none');
    await db.close();
    return dump;
  })();
  return pgliteTemplate;
}

function pgliteStore(): SqlStore {
  const db = pgliteModel().then((dump) => PGlite.create({ loadDataDir: dump }));
  cleanups.push(async () => (await db).close());
  return new SqlStore(db.then((ready) => new PglitePool(ready)));
}

// :: PostgreSQL

const PG_URL = process.env['PETSHOP_PG_URL'];
const tag = `${process.pid}_${Math.random().toString(36).slice(2, 8)}`;
let pgAdmin: pg.Pool | undefined;
let pgTemplate: Promise<string> | undefined;
let pgCount = 0;

const urlOf = (database: string) => {
  const url = new URL(PG_URL!);
  url.pathname = `/${database}`;
  return url.toString();
};

function admin(): pg.Pool {
  pgAdmin ??= new pg.Pool({ connectionString: PG_URL, max: 2 });
  return pgAdmin;
}

/** O banco modelo no PostgreSQL: criado, migrado e semeado uma vez por arquivo; sem conexões depois (é o TEMPLATE). */
function pgModel(): Promise<string> {
  pgTemplate ??= (async () => {
    const name = `petshop_tpl_${tag}`;
    await admin().query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    await admin().query(`CREATE DATABASE ${name}`);
    const pool = new pg.Pool({ connectionString: urlOf(name), max: 4 });
    try {
      await new SqlBackend({ pool: new PgConnectionPool(pool), today: () => TODAY, config: CONFIG }).ready();
    } finally {
      await pool.end();
    }
    return name;
  })();
  return pgTemplate;
}

function pgStore(): SqlStore {
  const name = `petshop_t_${tag}_${++pgCount}`;
  const pool = pgModel().then(async (template) => {
    await admin().query(`CREATE DATABASE ${name} TEMPLATE ${template}`);
    const created = new pg.Pool({ connectionString: urlOf(name), max: 8 });
    // a limpeza apaga o banco com FORCE: os clientes ociosos caem com 57P01, o que é esperado
    created.on('error', () => undefined);
    return created;
  });
  cleanups.push(async () => {
    await (await pool).end();
    await admin().query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
  });
  return new SqlStore(pool.then((ready) => new PgConnectionPool(ready)));
}

afterAll(async () => {
  if (!pgAdmin) return;
  if (pgTemplate) await admin().query(`DROP DATABASE IF EXISTS ${await pgTemplate} WITH (FORCE)`);
  await pgAdmin.end();
});

// :: Comum

/** Uma base nova (a semente da âncora dos testes, sem alterações). */
export function newStore(): Store {
  switch (BACKEND) {
    case 'memory':
      return new MemoryJournal();
    case 'pglite':
    case 'nest-pglite':
      return pgliteStore();
    case 'pg':
    case 'nest-pg':
      if (!PG_URL) throw new Error('PETSHOP_BACKEND=pg pede PETSHOP_PG_URL');
      return pgStore();
  }
}

/** Opções da API de teste além das fixas (relógio, espera). */
export type TestOptions = Pick<ServerOptions, 'clock' | 'sleep'>;

/** A API sobre uma base, com o relógio fixo e sem latência. */
export function apiOn(store: Store, extra: TestOptions = {}): PetshopApi {
  const options = { today: () => TODAY, now: () => `${TODAY}T11:30`, config: CONFIG, ...extra };
  if (store instanceof MemoryJournal) return createMemoryApi({ journal: store, ...options });
  return BACKEND.startsWith('nest-') ? nestApi(store, options) : createSqlApi({ pool: store.pool, ...options });
}

/** O backend sobre uma base (para os testes dos repositórios). */
export function backendOn(store: Store): PetshopBackend {
  return store instanceof MemoryJournal
    ? new MemoryBackend({ journal: store, today: () => TODAY, config: CONFIG })
    : new SqlBackend({ pool: store.pool, today: () => TODAY, config: CONFIG });
}

// :: Nest

/** A API sobre o aplicativo Nest em processo: o pedido vai por HTTP (`fetch`) a uma porta livre do 127.0.0.1. */
function nestApi(store: SqlStore, options: ServerOptions & { config: typeof CONFIG }): PetshopApi {
  const started = (async () => {
    const nest = await createPetshopApp({ pool: store.pool, logger: ['error'], ...options });
    const http = nest.app.getHttpServer() as HttpServer;
    await new Promise<void>((resolve) => http.listen(0, '127.0.0.1', resolve));
    cleanups.unshift(async () => {
      http.closeAllConnections();
      await nest.app.close();
    });
    return { nest, origin: `http://127.0.0.1:${(http.address() as AddressInfo).port}` };
  })();
  // o servidor do núcleo (tarefas, relógio) só existe depois da partida; quem o usa nos testes espera um pedido antes
  const api: PetshopApi = {
    get server(): never {
      throw new Error('API do Nest: use os purchase_orders HTTP');
    },
    async handle(request) {
      const { origin } = await started;
      const url = new URL(request.url);
      const body = request.method === 'GET' || request.method === 'HEAD' ? undefined : await request.arrayBuffer();
      return fetch(`${origin}${url.pathname}${url.search}`, {
        method: request.method,
        headers: request.headers,
        ...(body && body.byteLength > 0 && { body }),
        redirect: 'manual',
      });
    },
  };
  return api;
}
