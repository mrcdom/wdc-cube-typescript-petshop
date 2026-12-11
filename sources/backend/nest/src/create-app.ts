/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Builds the Nest application over a connection pool: the `SqlBackend` (petshop-backend-sql), the core server and
 * the root module. Used by `main.ts` (pg.Pool from the environment) and by the API suite (PGlite, test PostgreSQL).
 */
import 'reflect-metadata';
import type { INestApplication, LogLevel } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import { type DemoConfig } from 'petshop-backend-domain';
import { Server, type ServerOptions } from 'petshop-backend-resources';
import { SqlBackend, type SqlBackendOptions } from 'petshop-backend-sql';
import { AppModule } from './app.module';

/** Initial demo configuration on the server: no simulated latency or failure (the one stored in the database wins). */
export const SERVER_DEMO_CONFIG: DemoConfig = { latencyMin: 0, latencyMax: 0, failRate: 0 };

/** Application options. */
export interface PetshopNestAppOptions extends ServerOptions {
  pool: SqlBackendOptions['pool'];
  /** Demo configuration on the first load (default: `SERVER_DEMO_CONFIG`). */
  config?: Partial<DemoConfig>;
  /** Nest log levels (default: Nest's own; `false` silences). */
  logger?: LogLevel[] | false;
}

/** The built application, with the backend and the core server. */
export interface PetshopNestApp {
  app: INestApplication;
  backend: SqlBackend;
  server: Server;
}

/** Creates the application (without listening). The database is migrated and seeded, if empty, before the application is ready. */
export async function createPetshopApp(options: PetshopNestAppOptions): Promise<PetshopNestApp> {
  const { pool, config, logger, ...serverOptions } = options;
  const backend = new SqlBackend({ pool, config: { ...SERVER_DEMO_CONFIG, ...config }, ...(serverOptions.today && { today: serverOptions.today }) });
  const server = new Server(backend, serverOptions);
  await backend.ready();
  const app = await NestFactory.create(AppModule.forRoot({ backend, server, options: serverOptions }), new ExpressAdapter(), {
    bodyParser: false,
    ...(logger !== undefined && { logger }),
  });
  app.setGlobalPrefix('api');
  await app.init();
  return { app, backend, server };
}
