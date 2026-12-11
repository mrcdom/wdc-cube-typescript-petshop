/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Server startup. Environment variables:
 *
 * - `DATABASE_URL` — PostgreSQL (default `postgres://postgres:petshop@127.0.0.1:5432/petshop`, the compose one);
 * - `PG_POOL_MAX` — pool connections (default 10);
 * - `PORT` / `HOST` — where to listen (default 3000 on 0.0.0.0);
 * - `PETSHOP_URL_SECRET` — the secret of what the server signs (file addresses, the sessions' address keys), at
 *   least 16 characters; without it, a random one per process (whatever was signed dies with a restart, and every
 *   replica would sign differently).
 *
 * On startup the database is migrated and, if empty (or from another seed version), seeded. While the database does
 * not accept connections (the container still starting), it retries.
 */
import { Logger } from '@nestjs/common';
import pg from 'pg';
import { PgConnectionPool } from 'wdc-framework-persistence/pg';
import { createPetshopApp } from './create-app';

const logger = new Logger('petshop');
const DATABASE_URL = process.env['DATABASE_URL'] ?? 'postgres://postgres:petshop@127.0.0.1:5432/petshop';
const PORT = Number(process.env['PORT'] ?? 3000);
const HOST = process.env['HOST'] ?? '0.0.0.0';
const URL_SECRET = process.env['PETSHOP_URL_SECRET'] || undefined;

async function main(): Promise<void> {
  const pool = new pg.Pool({ connectionString: DATABASE_URL, max: Number(process.env['PG_POOL_MAX'] ?? 10) });
  pool.on('error', (error) => logger.warn(`idle connection dropped: ${error.message}`));
  for (let attempt = 1; ; attempt++) {
    try {
      await pool.query('SELECT 1');
      break;
    } catch (caught) {
      if (attempt >= 30) throw caught;
      logger.warn(`database unavailable (${String(caught)}); retrying in 1 s`);
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
  const started = performance.now();
  if (!URL_SECRET) logger.warn('PETSHOP_URL_SECRET is not set: a random secret per process signs the addresses');
  const { app } = await createPetshopApp({ pool: new PgConnectionPool(pool), ...(URL_SECRET && { secret: URL_SECRET }) });
  logger.log(`database ready in ${Math.round(performance.now() - started)} ms`);
  app.enableShutdownHooks();
  app.getHttpAdapter().getInstance().set('trust proxy', true);
  await app.listen(PORT, HOST);
  logger.log(`API at http://${HOST}:${PORT}/api`);
  const stop = async () => {
    await app.close();
    await pool.end();
  };
  process.once('SIGTERM', () => void stop());
  process.once('SIGINT', () => void stop());
}

main().catch((caught: unknown) => {
  logger.error(caught instanceof Error ? (caught.stack ?? caught.message) : String(caught));
  process.exit(1);
});
