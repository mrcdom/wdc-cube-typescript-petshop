/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `pnpm --filter petshop-backend-nest seed`: migra e semeia de novo a base de `DATABASE_URL` (a âncora é hoje),
 * apagando as alterações. A partida do servidor já semeia uma base vazia; isto é para recomeçar a demonstração.
 */
import pg from 'pg';
import { SqlBackend } from 'petshop-backend-sql';
import { PgConnectionPool } from 'wdc-framework-persistence/pg';
import { SERVER_DEMO_CONFIG } from './create-app';

const pool = new pg.Pool({ connectionString: process.env['DATABASE_URL'] ?? 'postgres://postgres:petshop@127.0.0.1:5432/petshop', max: 2 });
try {
  const backend = new SqlBackend({ pool: new PgConnectionPool(pool), config: SERVER_DEMO_CONFIG });
  const state = await backend.demo.restore();
  console.log(`semente carregada: âncora ${state.anchor}, ${state.seedMs} ms`);
} finally {
  await pool.end();
}
