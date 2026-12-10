/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Monta o aplicativo Nest sobre um pool de conexões: o `SqlBackend` (petshop-backend-sql), o servidor do núcleo e o
 * módulo raiz. Usado pelo `main.ts` (pg.Pool do ambiente) e pela suíte da API (PGlite, PostgreSQL de teste).
 */
import 'reflect-metadata';
import type { INestApplication, LogLevel } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import { type DemoConfig } from 'petshop-backend-domain';
import { Server, type ServerOptions } from 'petshop-backend-resources';
import { SqlBackend, type SqlBackendOptions } from 'petshop-backend-sql';
import { AppModule } from './app.module';

/** Configuração inicial da demonstração no servidor: sem latência nem falha simuladas (a gravada no banco vale). */
export const SERVER_DEMO_CONFIG: DemoConfig = { latencyMin: 0, latencyMax: 0, failRate: 0 };

/** Opções do aplicativo. */
export interface PetshopNestAppOptions extends ServerOptions {
  pool: SqlBackendOptions['pool'];
  /** Configuração da demonstração na primeira carga (padrão: `SERVER_DEMO_CONFIG`). */
  config?: Partial<DemoConfig>;
  /** Níveis de registro do Nest (padrão: os do Nest; `false` cala). */
  logger?: LogLevel[] | false;
}

/** O aplicativo montado, com o backend e o servidor do núcleo. */
export interface PetshopNestApp {
  app: INestApplication;
  backend: SqlBackend;
  server: Server;
}

/** Cria o aplicativo (sem escutar). A base é migrada e semeada, se vazia, antes de o aplicativo ficar pronto. */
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
