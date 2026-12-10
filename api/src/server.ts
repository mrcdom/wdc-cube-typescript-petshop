/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O servidor da demonstração: monta a base (semente + diário) sob demanda, atende os pedidos pelas
 * rotas, simula latência e falhas, grava as alterações no diário antes de responder e guarda as
 * tarefas lentas (importação, autorização de pagamento).
 */
import type { User } from 'petshop-presentation/domain';
import { failure, HttpError, json, noContent } from './http';
import { negotiate, Translator, type Msg } from './i18n/i18n';
import type { CompiledRoute, Ctx } from './route';
import { generate, SEED_VERSION } from './seed/index';
import type { DemoConfig, Journal, JournalMeta } from './store/journal';
import { Database, type Store } from './store/store';
import { localNow } from './util/dates';

/** Configuração padrão da demo: 150 a 600 ms, sem falhas. */
export const DEFAULT_CONFIG: DemoConfig = { latencyMin: 150, latencyMax: 600, failRate: 0 };

/** Tarefa lenta, acompanhada por `GET /tarefas/:id`. */
export interface Task {
  id: number;
  kind: string;
  /** Instante de início (ms). */
  startedAt: number;
  /** Duração simulada (ms). */
  duration: number;
  /** Resultado entregue ao fim. */
  result: unknown;
  /** Mensagem de falha (a tarefa termina com erro), traduzida no idioma de quem consulta. */
  error?: Msg;
}

/** Opções do servidor. */
export interface ServerOptions {
  journal: Journal;
  /** Data de hoje (`AAAA-MM-DD`) para a 1ª âncora; padrão: o relógio local. */
  today?: () => string;
  /** Agora (`AAAA-MM-DDTHH:MM`) para registros novos; padrão: o relógio local. */
  now?: () => string;
  /** Configuração inicial (a gravada no diário prevalece). */
  config?: Partial<DemoConfig>;
  /** Espera (ms); os testes trocam por uma espera nula. */
  sleep?: (ms: number) => Promise<void>;
  /** Relógio em ms (tarefas). */
  clock?: () => number;
}

interface State {
  db: Database;
  meta: JournalMeta;
  /** Tempo da última geração (ms). */
  seedMs: number;
}

/** O servidor. */
export class Server {
  readonly journal: Journal;
  readonly tasks = new Map<number, Task>();
  #taskSeq = 0;
  #state: Promise<State> | undefined;
  readonly #options: ServerOptions;
  #routes: CompiledRoute[] = [];

  constructor(options: ServerOptions) {
    this.#options = options;
    this.journal = options.journal;
  }

  /** Instala as rotas (o roteador faz isso). */
  setRoutes(routes: CompiledRoute[]): void {
    this.#routes = routes;
  }

  /** Data de hoje. */
  today(): string {
    return this.#options.today?.() ?? localNow().slice(0, 10);
  }

  /** Agora, para registros novos. */
  now(): string {
    return this.#options.now?.() ?? localNow();
  }

  /** Relógio em ms. */
  clock(): number {
    return this.#options.clock?.() ?? Date.now();
  }

  /** A base pronta (gera na 1ª chamada). */
  state(): Promise<State> {
    this.#state ??= this.#boot().catch((caught: unknown) => {
      this.#state = undefined;
      throw caught;
    });
    return this.#state;
  }

  async #boot(): Promise<State> {
    const { meta: stored, changes } = await this.journal.load();
    let meta: JournalMeta;
    if (stored && stored.seedVersion === SEED_VERSION) {
      meta = stored;
    } else {
      // 1ª carga, ou geração de outra versão: o diário antigo não vale para a base nova
      if (stored) await this.journal.clear();
      meta = { anchor: this.today(), seedVersion: SEED_VERSION, config: { ...DEFAULT_CONFIG, ...this.#options.config, ...stored?.config } };
      await this.journal.writeMeta(meta);
    }
    const started = performance.now();
    const db = new Database(generate(meta.anchor));
    if (stored?.seedVersion === SEED_VERSION) db.replay(changes);
    return { db, meta, seedMs: Math.round(performance.now() - started) };
  }

  /** Restaura a base: apaga o diário e os blobs, e gera de novo com a âncora de hoje. */
  async restore(): Promise<State> {
    const { meta } = await this.state();
    await this.journal.clear();
    const fresh: JournalMeta = { anchor: this.today(), seedVersion: SEED_VERSION, config: meta.config };
    await this.journal.writeMeta(fresh);
    this.tasks.clear();
    const started = performance.now();
    const state: State = { db: new Database(generate(fresh.anchor)), meta: fresh, seedMs: 0 };
    state.seedMs = Math.round(performance.now() - started);
    this.#state = Promise.resolve(state);
    return state;
  }

  /** Troca a configuração da demo. */
  async setConfig(config: DemoConfig): Promise<void> {
    const state = await this.state();
    state.meta = { ...state.meta, config };
    await this.journal.writeMeta(state.meta);
  }

  /** Cria uma tarefa lenta. */
  startTask(kind: string, duration: number, result: unknown, error?: Msg): Task {
    const task: Task = { id: ++this.#taskSeq, kind, startedAt: this.clock(), duration, result, ...(error !== undefined && { error }) };
    this.tasks.set(task.id, task);
    return task;
  }

  /** Atende um pedido cujo caminho já é relativo à base da API (`/tutores?...`). */
  async dispatch(request: Request, path: string): Promise<Response> {
    // o idioma das mensagens e documentos: o pedido escolhe pelo `Accept-Language`
    const i18n = Translator.of(negotiate(request.headers.get('Accept-Language')));
    const route = this.#find(request.method, path);
    if (route === 'method') return failure(405, 'metodo', i18n.t('server.method', { method: request.method, path }));
    if (!route) return failure(404, 'nao_encontrado', i18n.t('server.routeNotFound', { method: request.method, path }));
    const [compiled, match] = route;
    const state = await this.state();
    const { config } = state.meta;
    if (compiled.simulate !== false) {
      const { latencyMin, latencyMax } = config;
      const delay = latencyMin + Math.random() * Math.max(0, latencyMax - latencyMin);
      if (delay > 0) await (this.#options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms))))(delay);
      if (config.failRate > 0 && Math.random() < config.failRate) {
        return failure(500, 'falha_simulada', i18n.t('server.simulated'));
      }
    }
    // a base pode ter sido restaurada durante a espera
    const { db: database } = await this.state();
    // a base no idioma do pedido: os textos de catálogo chegam e são gravados nele
    const db = database.view(i18n.locale);
    const url = new URL(request.url);
    const params: Record<string, string> = {};
    compiled.names.forEach((name, i) => (params[name] = decodeURIComponent(match[i + 1]!)));
    let user: User | undefined;
    if (compiled.auth !== false) {
      user = userOfToken(db, request);
      if (!user) return failure(401, 'sessao', i18n.t('server.session'));
      if (compiled.profiles && !compiled.profiles.includes(user.profile)) return failure(403, 'acesso', i18n.t('server.forbidden'));
    }
    const ctx: Ctx = { request, url, params, query: url.searchParams, db, server: this, user: user!, i18n };
    try {
      const result = await compiled.run(ctx);
      await this.journal.write(database.takePending());
      if (result instanceof Response) return result;
      return result === undefined ? noContent() : json(result);
    } catch (caught) {
      // uma rota que falhou no meio pode ter alterado a memória: o que foi alterado fica, mas é gravado
      await this.journal.write(database.takePending());
      if (caught instanceof HttpError) return failure(caught.status, caught.code, i18n.t(caught.msg));
      throw caught;
    }
  }

  #find(method: string, path: string): [CompiledRoute, RegExpExecArray] | 'method' | undefined {
    let other = false;
    for (const route of this.#routes) {
      const match = route.regex.exec(path);
      if (!match) continue;
      if (route.method === method) return [route, match];
      other = true;
    }
    return other ? 'method' : undefined;
  }
}

/** O usuário do token (`demo.<id>.<aleatório>`), se existir na base. */
export function userOfToken(db: Store, request: Request): User | undefined {
  const match = /^Bearer demo\.(\d+)\.[a-z0-9]+$/.exec(request.headers.get('Authorization') ?? '');
  return match ? db.c('usuarios').get(Number(match[1])) : undefined;
}
