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
 * - `PETSHOP_ES_URL` — Elasticsearch 9 (e.g. `http://127.0.0.1:9200`): the lists of products, customers and pets, their
 *   panels, the dashboard and the reports read its indexes, kept in step with the writes through the database's
 *   outbox (each index an alias, built when missing, empty or of another version; docs/search.md); unset, everything
 *   over SQL. With Elasticsearch down at the start, the server starts anyway: the lists answer over SQL, and the
 *   indexes are built in the background, retried with a backoff until it answers;
 * - `PETSHOP_ES_INDEX_PREFIX` — before the indices' names (default `petshop-`: the aliases `petshop-products`…).
 *
 * On startup the database is migrated and, if empty (or from another seed version), seeded. While the database does
 * not accept connections (the container still starting), it retries.
 */
import { Logger } from '@nestjs/common';
import pg from 'pg';
import { PgConnectionPool } from 'wdc-persistence-node/pg';
import { elasticSearch } from 'petshop-backend-search/node';
import { createPetshopApp } from './create-app';

const logger = new Logger('petshop');
const DATABASE_URL = process.env['DATABASE_URL'] ?? 'postgres://postgres:petshop@127.0.0.1:5432/petshop';
const PORT = Number(process.env['PORT'] ?? 3000);
const HOST = process.env['HOST'] ?? '0.0.0.0';
const URL_SECRET = process.env['PETSHOP_URL_SECRET'] || undefined;
const ES_URL = process.env['PETSHOP_ES_URL'] || undefined;
const ES_INDEX_PREFIX = process.env['PETSHOP_ES_INDEX_PREFIX'] || undefined;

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
  const search = ES_URL ? elasticSearch({ node: ES_URL, ...(ES_INDEX_PREFIX && { indexPrefix: ES_INDEX_PREFIX }) }) : undefined;
  logger.log(search ? `search: Elasticsearch at ${ES_URL}` : 'search: none (everything over SQL)');
  const { app } = await createPetshopApp({ pool: new PgConnectionPool(pool), ...(URL_SECRET && { secret: URL_SECRET }), ...(search && { search }) });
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
