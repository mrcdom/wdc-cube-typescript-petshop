/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `pnpm --filter petshop-backend-nest seed`: migrates and reseeds the `DATABASE_URL` database (the anchor is today),
 * wiping the changes. Server startup already seeds an empty database; this is for restarting the demo.
 */
import pg from 'pg';
import { PersistenceBackend } from 'petshop-backend-persistence';
import { nodeDatabase } from 'petshop-backend-persistence/node';
import { PgConnectionPool } from 'wdc-persistence-node/pg';
import { SERVER_DEMO_CONFIG } from './create-app';

const pool = new pg.Pool({ connectionString: process.env['DATABASE_URL'] ?? 'postgres://postgres:petshop@127.0.0.1:5432/petshop', max: 2 });
try {
  const backend = new PersistenceBackend({ database: nodeDatabase(new PgConnectionPool(pool)), config: SERVER_DEMO_CONFIG });
  const state = await backend.demo.restore();
  console.log(`seed loaded: anchor ${state.anchor}, ${state.seedMs} ms`);
} finally {
  await pool.end();
}
