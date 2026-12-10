/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Partida do servidor. Variáveis de ambiente:
 *
 * - `DATABASE_URL` — PostgreSQL (padrão `postgres://postgres:petshop@127.0.0.1:5432/petshop`, o do compose);
 * - `PG_POOL_MAX` — conexões do pool (padrão 10);
 * - `PORT` / `HOST` — onde escutar (padrão 3000 em 0.0.0.0).
 *
 * Na partida a base é migrada e, se vazia (ou de outra versão da semente), semeada. Enquanto o banco não aceita
 * conexões (o contêiner ainda subindo), tenta de novo.
 */
import { Logger } from '@nestjs/common';
import pg from 'pg';
import { PgConnectionPool } from 'wdc-framework-persistence/pg';
import { createPetshopApp } from './create-app';

const logger = new Logger('petshop');
const DATABASE_URL = process.env['DATABASE_URL'] ?? 'postgres://postgres:petshop@127.0.0.1:5432/petshop';
const PORT = Number(process.env['PORT'] ?? 3000);
const HOST = process.env['HOST'] ?? '0.0.0.0';

async function main(): Promise<void> {
  const pool = new pg.Pool({ connectionString: DATABASE_URL, max: Number(process.env['PG_POOL_MAX'] ?? 10) });
  pool.on('error', (error) => logger.warn(`conexão ociosa caiu: ${error.message}`));
  for (let attempt = 1; ; attempt++) {
    try {
      await pool.query('SELECT 1');
      break;
    } catch (caught) {
      if (attempt >= 30) throw caught;
      logger.warn(`banco indisponível (${String(caught)}); nova tentativa em 1 s`);
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
  const started = performance.now();
  const { app } = await createPetshopApp({ pool: new PgConnectionPool(pool) });
  logger.log(`base pronta em ${Math.round(performance.now() - started)} ms`);
  app.enableShutdownHooks();
  app.getHttpAdapter().getInstance().set('trust proxy', true);
  await app.listen(PORT, HOST);
  logger.log(`API em http://${HOST}:${PORT}/api`);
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
