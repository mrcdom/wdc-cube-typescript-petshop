/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Builds the Nest application over a connection pool: the `PersistenceBackend` (petshop-backend-persistence), the core server and
 * the root module. Used by `main.ts` (pg.Pool from the environment) and by the API suite (PGlite, test PostgreSQL).
 */
import 'reflect-metadata';
import type { INestApplication, LogLevel } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import { type DemoConfig, type SearchBackend } from 'petshop-backend-domain';
import { installServerApi, Server, type ServerOptions } from 'petshop-backend-business';
import { PersistenceBackend, type PersistenceBackendOptions } from 'petshop-backend-persistence';
import { nodeDatabase } from 'petshop-backend-persistence/node';
import type { ConnectionPoolSource } from 'wdc-persistence-node';
import { AppModule } from './app.module';

/** Initial demo configuration on the server: no simulated latency or failure (the one stored in the database wins). */
export const SERVER_DEMO_CONFIG: DemoConfig = { latencyMin: 0, latencyMax: 0, failRate: 0 };

/** Application options. */
export interface PetshopNestAppOptions extends ServerOptions {
  /** The connections (a `PgConnectionPool` over a `pg.Pool`; in the tests, a pool over PGlite). */
  pool: ConnectionPoolSource;
  /** Demo configuration on the first load (default: `SERVER_DEMO_CONFIG`). */
  config?: Partial<DemoConfig>;
  /** Nest log levels (default: Nest's own; `false` silences). */
  logger?: LogLevel[] | false;
  /**
   * The search side (petshop-backend-search): `elasticSearch` when `PETSHOP_ES_URL` is set (`main.ts`); absent,
   * everything over SQL. When its build fails at the start (Elasticsearch down), the application starts anyway, the
   * lists answer over SQL, and the index is built in the background, retried with a backoff (`searchRetry`).
   */
  search?: SearchBackend;
  /** The backoff of the search side's retries (`PersistenceBackendOptions.searchRetry`). */
  searchRetry?: PersistenceBackendOptions['searchRetry'];
}

/** The built application, with the backend and the core server. */
export interface PetshopNestApp {
  app: INestApplication;
  backend: PersistenceBackend;
  server: Server;
}

/** Creates the application (without listening). The database is migrated and seeded, if empty, before the application is ready. */
export async function createPetshopApp(options: PetshopNestAppOptions): Promise<PetshopNestApp> {
  // first of all: the actions the server's code runs go to their implementations, in the process
  installServerApi();
  const { pool, config, logger, search, searchRetry, ...serverOptions } = options;
  const backend = new PersistenceBackend({
    database: nodeDatabase(pool),
    config: { ...SERVER_DEMO_CONFIG, ...config },
    ...(search && { search }),
    ...(searchRetry && { searchRetry }),
    ...(serverOptions.today && { today: serverOptions.today }),
  });
  const server = new Server(backend, serverOptions);
  await server.ready();
  const app = await NestFactory.create(AppModule.forRoot({ backend, server, options: serverOptions }), new ExpressAdapter(), {
    bodyParser: false,
    ...(logger !== undefined && { logger }),
  });
  app.setGlobalPrefix('api');
  await app.init();
  return { app, backend, server };
}
