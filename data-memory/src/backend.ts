/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O backend em memória: as tabelas sob o `MemoryTransactionService`, carregadas da semente mais o diário; cada
 * commit vai ao diário (`onCommit`) antes de a transação terminar, então a resposta só sai com a alteração gravada
 * (um F5 logo depois já a vê). Os pedidos são atendidos um de cada vez (`exclusive`): o serviço de transações tem um
 * único fluxo.
 */
import {
  COLLECTION_NAMES,
  createApi,
  DEFAULT_CONFIG,
  generate,
  SEED_VERSION,
  type CollectionName,
  type DataContext,
  type DemoConfig,
  type DemoState,
  type Locale,
  type PetshopApi,
  type PetshopBackend,
  type PetshopData,
  type SeedData,
  type ServerOptions,
  type StockLevelKey,
  stockKey,
} from 'petshop-core';
import { MemoryTransactionService, type MemoryChange } from 'wdc-framework-memory';
import { MemoryJournal, type Change, type Journal, type JournalMeta } from './journal';
import { LegacyViews } from './legacy-store';
import { MemoryRepository } from './repository';
import { buildQueries, createTables, type Queries, type Tables } from './tables';

/** Opções do backend em memória. */
export interface MemoryBackendOptions {
  /** Onde as alterações ficam (padrão: memória). */
  journal?: Journal;
  /** Data de hoje (`AAAA-MM-DD`) para a 1ª âncora; padrão: o relógio local. */
  today?: () => string;
  /** Configuração inicial (a gravada no diário prevalece). */
  config?: Partial<DemoConfig>;
}

const localToday = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};

/** O backend em memória. */
export class MemoryBackend implements PetshopBackend {
  readonly journal: Journal;
  readonly transactions: MemoryTransactionService;
  readonly tables: Tables;
  readonly #legacy: LegacyViews;
  readonly #queries = new Map<Locale, Queries>();
  readonly #options: MemoryBackendOptions;
  #state: Promise<DemoState> | undefined;

  constructor(options: MemoryBackendOptions = {}) {
    this.#options = options;
    this.journal = options.journal ?? new MemoryJournal();
    this.transactions = new MemoryTransactionService({ onCommit: (changes) => this.journal.write(changes.map(toChange)) });
    this.tables = createTables(this.transactions);
    this.#legacy = new LegacyViews(this.tables);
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

  serve<T>(work: () => Promise<T>): Promise<T> {
    return this.transactions.exclusive(async () => {
      await this.#ready();
      return work();
    });
  }

  open(context: DataContext): PetshopData {
    const { locale } = context;
    let queries = this.#queries.get(locale);
    if (!queries) this.#queries.set(locale, (queries = buildQueries(this.tables, locale)));
    const repo = <N extends CollectionName>(name: N) => ({ name, table: this.tables[name], query: queries[name], locale });
    const journal = this.journal;
    return {
      context,
      transactions: this.transactions,
      files: { put: (blob) => journal.putBlob(blob), get: (id) => journal.getBlob(id) },
      units: new MemoryRepository(repo('unidades')),
      users: new MemoryRepository(repo('usuarios')),
      passwords: new MemoryRepository(repo('senhas')),
      species: new MemoryRepository(repo('especies')),
      breeds: new MemoryRepository(repo('racas')),
      customers: new MemoryRepository(repo('tutores')),
      pets: new MemoryRepository(repo('pets')),
      vaccines: new MemoryRepository(repo('vacinas')),
      medicalNotes: new MemoryRepository(repo('prontuario')),
      services: new MemoryRepository(repo('servicos')),
      visits: new MemoryRepository(repo('atendimentos')),
      categories: new MemoryRepository(repo('categorias')),
      suppliers: new MemoryRepository(repo('fornecedores')),
      products: new MemoryRepository(repo('produtos')),
      stock: new MemoryRepository(repo('estoque'), (key: StockLevelKey) => stockKey(key.productId, key.unitId)),
      stockMovements: new MemoryRepository(repo('movimentos')),
      purchaseOrders: new MemoryRepository(repo('pedidos')),
      sales: new MemoryRepository(repo('vendas')),
      cashRegisters: new MemoryRepository(repo('caixas')),
      campaigns: new MemoryRepository(repo('campanhas')),
      fileRecords: new MemoryRepository(repo('arquivos')),
      withLocale: (other) => this.open({ ...context, locale: other }),
      legacy: this.#legacy.view(locale),
    };
  }

  readonly demo = {
    state: (): Promise<DemoState> => this.#ready(),
    setConfig: async (config: DemoConfig): Promise<void> => {
      const state = await this.#ready();
      state.config = config;
      await this.journal.writeMeta({ anchor: state.anchor, seedVersion: state.seedVersion, config });
    },
    restore: async (): Promise<DemoState> => {
      const { config } = await this.#ready();
      await this.journal.clear();
      const meta: JournalMeta = { anchor: this.#today(), seedVersion: SEED_VERSION, config };
      await this.journal.writeMeta(meta);
      const state = this.#load(meta, []);
      this.#state = Promise.resolve(state);
      return state;
    },
    counts: async (): Promise<Record<CollectionName, number>> => {
      await this.#ready();
      const counts = {} as Record<CollectionName, number>;
      for (const name of COLLECTION_NAMES) counts[name] = this.tables[name].size;
      return counts;
    },
    storage: (): Promise<{ changes: number; blobBytes: number }> => this.journal.size(),
  };

  // :: Carga

  async #boot(): Promise<DemoState> {
    const { meta: stored, changes } = await this.journal.load();
    let meta: JournalMeta;
    if (stored && stored.seedVersion === SEED_VERSION) {
      meta = stored;
    } else {
      // 1ª carga, ou geração de outra versão: o diário antigo não vale para a base nova
      if (stored) await this.journal.clear();
      meta = { anchor: this.#today(), seedVersion: SEED_VERSION, config: { ...DEFAULT_CONFIG, ...this.#options.config, ...stored?.config } };
      await this.journal.writeMeta(meta);
    }
    return this.#load(meta, stored?.seedVersion === SEED_VERSION ? changes : []);
  }

  /** Carrega a semente da âncora nas tabelas e aplica as alterações do diário (fora de transação). */
  #load(meta: JournalMeta, changes: readonly Change[]): DemoState {
    const started = performance.now();
    loadSeed(this.tables, generate(meta.anchor));
    for (const change of changes) {
      this.tables[change.collection]?.replay({
        table: change.collection,
        op: change.value === null ? 'delete' : 'update',
        key: change.key,
        ...(change.value !== null && { row: change.value as never }),
      });
    }
    return { anchor: meta.anchor, seedVersion: meta.seedVersion, seedMs: Math.round(performance.now() - started), config: meta.config };
  }
}

/** Carrega a semente nas tabelas (substitui o conteúdo). */
export function loadSeed(tables: Tables, seed: SeedData): void {
  for (const name of COLLECTION_NAMES) tables[name].load(seed[name] as never[]);
}

/** A alteração de um commit, como o diário a guarda (o último valor por coleção e chave; `null` = excluído). */
function toChange(change: MemoryChange): Change {
  return { collection: change.table as CollectionName, key: change.key as Change['key'], value: change.op === 'delete' ? null : change.row };
}

/** A API sobre os dados em memória (o servidor neutro do núcleo + este backend). */
export function createMemoryApi(options: MemoryBackendOptions & ServerOptions = {}): PetshopApi & { backend: MemoryBackend } {
  const backend = new MemoryBackend(options);
  return { ...createApi(backend, options), backend };
}
