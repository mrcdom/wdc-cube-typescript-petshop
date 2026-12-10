/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O backend SQL: os repositórios sobre a conexão da transação corrente (`TransactionAwareConnectionProvider`, com o
 * `DataGuard` à frente), as transações do `TransactionServiceImpl` (wdc-framework-persistence) e os controles da
 * demonstração. Na partida (`ready`), aplica as migrações e, com o banco vazio (ou a semente de outra versão),
 * carrega a semente do núcleo. Restaurar a demonstração esvazia as tabelas e recarrega a semente com a âncora de
 * hoje, numa transação.
 *
 * Os pedidos não precisam de vez (`serve` atende direto): cada um tem a sua transação, no seu fluxo assíncrono.
 */
import { DEFAULT_CONFIG, generate, SEED_VERSION, type CollectionName, type DataContext, type DemoConfig, type DemoState, type FileStore, type PetshopBackend, type PetshopData, type SeedData, type StoredBlob } from 'petshop-backend-domain';
import { createApi, type PetshopApi, type ServerOptions } from 'petshop-backend-resources';
import { TransactionAwareConnectionProvider, TransactionServiceImpl, type ConnectionPoolSource } from 'wdc-framework-persistence';
import { DataGuard, quoteName, type SqlExecutor } from 'wdc-framework-sql';
import { migrate } from './migrations';
import { SqlRepository } from './repository';
import { serialExecutor } from './serial-executor';
import { LOAD_ORDER, SQL_TYPE, TABLES } from './tables';

/** Opções do backend SQL. */
export interface SqlBackendOptions {
  /** As conexões (um `PgConnectionPool` sobre um `pg.Pool`; nos testes, um pool sobre o PGlite). */
  pool: ConnectionPoolSource;
  /** Data de hoje (`AAAA-MM-DD`) para a âncora da semente; padrão: o relógio local. */
  today?: () => string;
  /** Configuração inicial da demonstração (a gravada no banco prevalece). */
  config?: Partial<DemoConfig>;
}

const localToday = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};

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

/** O backend SQL. */
export class SqlBackend implements PetshopBackend {
  readonly transactions: TransactionServiceImpl;
  readonly connections: TransactionAwareConnectionProvider;
  /**
   * O executor dos repositórios: a conexão da transação corrente (ou uma do pool, fora dela), guardada, com as
   * consultas de cada conexão em fila (`serial-executor.ts`).
   */
  readonly executor: SqlExecutor;
  readonly #options: SqlBackendOptions;
  #state: Promise<DemoState> | undefined;

  constructor(options: SqlBackendOptions) {
    this.#options = options;
    this.transactions = new TransactionServiceImpl(options.pool);
    this.connections = new TransactionAwareConnectionProvider(options.pool);
    this.executor = DataGuard.wrap(serialExecutor(this.connections));
  }

  #today(): string {
    return this.#options.today?.() ?? localToday();
  }

  // :: PetshopBackend

  async ready(): Promise<void> {
    await this.#ready();
  }

  #ready(): Promise<DemoState> {
    this.#state ??= this.#boot().catch((caught: unknown) => {
      this.#state = undefined;
      throw caught;
    });
    return this.#state;
  }

  async serve<T>(work: () => Promise<T>): Promise<T> {
    await this.#ready();
    return work();
  }

  open(context: DataContext): PetshopData {
    const { locale } = context;
    const executor = this.executor;
    return {
      context,
      transactions: this.transactions,
      files: this.files,
      units: new SqlRepository('unidades', executor, locale),
      users: new SqlRepository('usuarios', executor, locale),
      passwords: new SqlRepository('senhas', executor, locale),
      species: new SqlRepository('especies', executor, locale),
      breeds: new SqlRepository('racas', executor, locale),
      customers: new SqlRepository('tutores', executor, locale),
      pets: new SqlRepository('pets', executor, locale),
      vaccines: new SqlRepository('vacinas', executor, locale),
      medicalNotes: new SqlRepository('prontuario', executor, locale),
      services: new SqlRepository('servicos', executor, locale),
      visits: new SqlRepository('atendimentos', executor, locale),
      categories: new SqlRepository('categorias', executor, locale),
      suppliers: new SqlRepository('fornecedores', executor, locale),
      products: new SqlRepository('produtos', executor, locale),
      stock: new SqlRepository('estoque', executor, locale),
      stockMovements: new SqlRepository('movimentos', executor, locale),
      purchaseOrders: new SqlRepository('pedidos', executor, locale),
      sales: new SqlRepository('vendas', executor, locale),
      cashRegisters: new SqlRepository('caixas', executor, locale),
      campaigns: new SqlRepository('campanhas', executor, locale),
      fileRecords: new SqlRepository('arquivos', executor, locale),
      withLocale: (other) => this.open({ ...context, locale: other }),
    };
  }

  /** Conteúdo dos arquivos: `arquivos_conteudo` (`bytea`). */
  readonly files: FileStore = {
    put: async (blob: StoredBlob): Promise<void> => {
      await this.executor.query(
        `INSERT INTO arquivos_conteudo (id, type, data) VALUES ($1, $2, $3) ON CONFLICT (id) DO UPDATE SET type = excluded.type, data = excluded.data`,
        [blob.id, blob.type, new Uint8Array(blob.data)],
      );
    },
    get: async (id: number): Promise<StoredBlob | undefined> => {
      const { rows } = await this.executor.query(`SELECT type, data FROM arquivos_conteudo WHERE id = $1`, [id]);
      const row = rows[0];
      if (!row) return undefined;
      const bytes = row['data'] as Uint8Array;
      return { id, type: String(row['type']), data: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer };
    },
  };

  readonly demo = {
    state: (): Promise<DemoState> => this.#ready(),
    setConfig: async (config: DemoConfig): Promise<void> => {
      const state = await this.#ready();
      await this.transactions.required(() => this.executor.query(`UPDATE demo_meta SET config = $1::jsonb WHERE id = 1`, [JSON.stringify(config)]));
      state.config = config;
    },
    restore: async (): Promise<DemoState> => {
      const { config } = await this.#ready();
      const state = await this.transactions.required(() => this.#seed(this.#today(), config));
      this.#state = Promise.resolve(state);
      return state;
    },
    counts: async (): Promise<Record<CollectionName, number>> => {
      await this.#ready();
      const { rows } = await this.executor.query(`SELECT ${LOAD_ORDER.map((name) => `(SELECT count(*) FROM ${name}) AS ${name}`).join(', ')}`, []);
      const counts = {} as Record<CollectionName, number>;
      for (const name of LOAD_ORDER) counts[name] = Number(rows[0]?.[name] ?? 0);
      return counts;
    },
    storage: async (): Promise<{ changes: number; blobBytes: number }> => {
      await this.#ready();
      const { rows } = await this.executor.query(
        `SELECT (SELECT count(*) FROM demo_change) AS changes, (SELECT coalesce(sum(octet_length(data)), 0) FROM arquivos_conteudo) AS bytes`,
        [],
      );
      return { changes: Number(rows[0]?.['changes'] ?? 0), blobBytes: Number(rows[0]?.['bytes'] ?? 0) };
    },
  };

  // :: Partida e carga

  /** Migra e, se preciso, carrega a semente (numa transação, sob a trava do esquema). */
  #boot(): Promise<DemoState> {
    return this.transactions.required(async () => {
      await migrate(this.executor);
      const { rows } = await this.executor.query(`SELECT to_char(anchor, 'YYYY-MM-DD') AS anchor, seed_version, seed_ms, config FROM demo_meta WHERE id = 1`, []);
      const meta = rows[0];
      if (meta && Number(meta['seed_version']) === SEED_VERSION) {
        const config = typeof meta['config'] === 'string' ? JSON.parse(meta['config']) : meta['config'];
        return { anchor: String(meta['anchor']), seedVersion: SEED_VERSION, seedMs: Number(meta['seed_ms']), config: config as DemoConfig };
      }
      // banco vazio, ou semente de outra versão: carga nova (a configuração gravada vale)
      const stored = meta ? ((typeof meta['config'] === 'string' ? JSON.parse(meta['config']) : meta['config']) as DemoConfig) : undefined;
      return this.#seed(this.#today(), { ...DEFAULT_CONFIG, ...this.#options.config, ...stored });
    });
  }

  /** Gera a semente da âncora e a carrega (na transação corrente); grava o estado da demonstração. */
  async #seed(anchor: string, config: DemoConfig): Promise<DemoState> {
    const started = performance.now();
    await loadSeed(this.executor, generate(anchor));
    const seedMs = Math.round(performance.now() - started);
    await this.executor.query(
      `INSERT INTO demo_meta (id, anchor, seed_version, seed_ms, config) VALUES (1, $1, $2, $3, $4::jsonb)
       ON CONFLICT (id) DO UPDATE SET anchor = excluded.anchor, seed_version = excluded.seed_version, seed_ms = excluded.seed_ms, config = excluded.config`,
      [anchor, SEED_VERSION, seedMs, JSON.stringify(config)],
    );
    return { anchor, seedVersion: SEED_VERSION, seedMs, config };
  }
}

/** A API sobre o SQL (o servidor neutro do núcleo + este backend). */
export function createSqlApi(options: SqlBackendOptions & ServerOptions): PetshopApi & { backend: SqlBackend } {
  const backend = new SqlBackend(options);
  return { ...createApi(backend, options), backend };
}
