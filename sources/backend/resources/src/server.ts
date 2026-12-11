/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O servidor neutro: atende os pedidos pelas rotas sobre um backend (`PetshopBackend`), simula latência e falhas e
 * guarda as tarefas lentas (importação, autorização de pagamento). Não sabe onde os dados moram.
 *
 * Transação por pedido: o `dispatch` roda cada rota que não é GET dentro de `data.transactions.required(...)`. As
 * escritas de um pedido são atômicas: um erro no meio (inclusive um `HttpError` de validação) desfaz tudo o que o
 * pedido gravou; o commit grava no armazenamento do backend (o diário, na memória) antes de a resposta sair. GET não
 * abre transação (só lê).
 */
import type { User } from 'petshop-shared-api';
import type { DataContext } from 'petshop-backend-domain';
import type { PetshopBackend, PetshopData } from 'petshop-backend-domain';
import { failure, HttpError, json, noContent } from './http';
import { negotiate, Translator, type Msg } from './i18n/i18n';
import type { CompiledRoute, Ctx } from './route';
import { userIdOfToken } from './resources/session/credentials';
import { localNow } from 'petshop-backend-domain/util/dates';

/** Tarefa lenta, acompanhada por `GET /tasks/:id`. */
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
  /** Data de hoje (`AAAA-MM-DD`); padrão: o relógio local. */
  today?: () => string;
  /** Agora (`AAAA-MM-DDTHH:MM`) para registros novos; padrão: o relógio local. */
  now?: () => string;
  /** Espera (ms); os testes trocam por uma espera nula. */
  sleep?: (ms: number) => Promise<void>;
  /** Relógio em ms (tarefas). */
  clock?: () => number;
}

/** O servidor. */
export class Server {
  readonly tasks = new Map<number, Task>();
  #taskSeq = 0;
  readonly #options: ServerOptions;
  #routes: CompiledRoute[] = [];

  constructor(
    readonly backend: PetshopBackend,
    options: ServerOptions = {},
  ) {
    this.#options = options;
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

  /** Cria uma tarefa lenta. */
  startTask(kind: string, duration: number, result: unknown, error?: Msg): Task {
    const task: Task = { id: ++this.#taskSeq, kind, startedAt: this.clock(), duration, result, ...(error !== undefined && { error }) };
    this.tasks.set(task.id, task);
    return task;
  }

  /** O contexto de dados de um pedido. */
  context(i18n: Translator, user: User | null): DataContext {
    return { locale: i18n.locale, today: () => this.today(), now: () => this.now(), user };
  }

  /** Atende um pedido cujo caminho já é relativo à base da API (`/customers?...`). */
  async dispatch(request: Request, path: string): Promise<Response> {
    // o idioma das mensagens e documentos: o pedido escolhe pelo `Accept-Language`
    const i18n = Translator.of(negotiate(request.headers.get('Accept-Language')));
    const route = this.#find(request.method, path);
    if (route === 'method') return failure(405, 'method_not_allowed', i18n.t('server.method', { method: request.method, path }));
    if (!route) return failure(404, 'not_found', i18n.t('server.routeNotFound', { method: request.method, path }));
    const [compiled, match] = route;
    await this.backend.ready();
    if (compiled.simulate !== false) {
      // a espera fica fora da vez de atender: pedidos simultâneos esperam juntos, como na rede
      const { config } = await this.backend.demo.state();
      const { latencyMin, latencyMax } = config;
      const delay = latencyMin + Math.random() * Math.max(0, latencyMax - latencyMin);
      if (delay > 0) await (this.#options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms))))(delay);
      if (config.failRate > 0 && Math.random() < config.failRate) {
        return failure(500, 'simulated_failure', i18n.t('server.simulated'));
      }
    }
    return this.backend.serve(async () => {
      const url = new URL(request.url);
      const params: Record<string, string> = {};
      compiled.names.forEach((name, i) => (params[name] = decodeURIComponent(match[i + 1]!)));
      let user: User | null = null;
      if (compiled.auth !== false) {
        user = await userOfToken(this.backend.open(this.context(i18n, null)), request);
        if (!user) return failure(401, 'session', i18n.t('server.session'));
        if (compiled.profiles && !compiled.profiles.includes(user.profile)) return failure(403, 'forbidden', i18n.t('server.forbidden'));
      }
      const data = this.backend.open(this.context(i18n, user));
      const ctx: Ctx = { request, url, params, query: url.searchParams, data, server: this, user: user!, i18n };
      try {
        const run = async () => compiled.run(ctx);
        const result = request.method === 'GET' ? await run() : await data.transactions.required(run);
        if (result instanceof Response) return result;
        return result === undefined ? noContent() : json(result);
      } catch (caught) {
        if (caught instanceof HttpError) return failure(caught.status, caught.code, i18n.t(caught.msg), caught.reason);
        throw caught;
      }
    });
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
export async function userOfToken(data: PetshopData, request: Request): Promise<User | null> {
  const id = userIdOfToken(request.headers.get('Authorization'));
  return id === null ? null : data.users.fetchById(id);
}
