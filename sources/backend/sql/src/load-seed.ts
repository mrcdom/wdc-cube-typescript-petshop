/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * A carga da semente nas tabelas, em lote.
 */
import type { SeedData } from 'petshop-backend-domain';
import { quoteName, type SqlExecutor } from 'wdc-framework-sql';
import { LOAD_ORDER, SQL_TYPE, TABLES } from './tables';

/** Linhas por comando na carga em lote. */
const BATCH = 4000;

/**
 * Carrega a semente nas tabelas (que esvazia antes), na transação corrente do executor: um `INSERT ... SELECT` por
 * lote, com as linhas num único parâmetro JSON (`jsonb_to_recordset`), os gatilhos de alteração calados, e as
 * sequências acertadas para depois do maior id, e as estatísticas das tabelas atualizadas (`ANALYZE`).
 */
export async function loadSeed(executor: SqlExecutor, seed: SeedData): Promise<void> {
  await executor.query(`SELECT set_config('petshop.seeding', 'on', true)`, []);
  await executor.query(`TRUNCATE ${[...LOAD_ORDER, 'arquivos_conteudo', 'demo_change'].join(', ')} RESTART IDENTITY CASCADE`, []);
  for (const name of LOAD_ORDER) {
    const { specs, sequence } = TABLES[name];
    const fields = new Set(specs.map((s) => s.field));
    const columns = specs.map((s) => quoteName(s.column)).join(', ');
    const definition = specs.map((s) => `${quoteName(s.column)} ${SQL_TYPE[s.type]}`).join(', ');
    const text = `INSERT INTO ${name} (${columns}) SELECT ${columns} FROM jsonb_to_recordset($1::jsonb) AS x(${definition})`;
    const records = seed[name] as unknown as Record<string, unknown>[];
    for (let start = 0; start < records.length; start += BATCH) {
      const rows = records.slice(start, start + BATCH).map((record) => {
        const row: Record<string, unknown> = {};
        for (const field of Object.keys(record)) if (!fields.has(field)) throw new Error(`${name}: campo da semente sem coluna: ${field}`);
        for (const spec of specs) row[spec.column] = record[spec.field] ?? null;
        return row;
      });
      await executor.query(text, [JSON.stringify(rows)]);
    }
    if (sequence) {
      await executor.query(`SELECT setval('${name}_id_seq', coalesce((SELECT max(id) FROM ${name}), 0) + 1, false)`, []);
    }
  }
  await executor.query(`SELECT set_config('petshop.seeding', 'off', true)`, []);
  // estatísticas já na carga: sem elas (até o autovacuum passar), o planejador não usa os índices nas subconsultas
  // por linha (a situação do tutor levava segundos em vez de dezenas de milissegundos)
  await executor.query(`ANALYZE ${LOAD_ORDER.join(', ')}`, []);
}
