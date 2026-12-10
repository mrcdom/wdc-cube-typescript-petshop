/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O contexto de um pedido, num `AsyncLocalStorage`: o idioma (`Accept-Language`), o relógio da demonstração, o
 * usuário (posto pela guarda) e os dados abertos nesse contexto (`DataContext` → `PetshopData`). O middleware abre
 * o contexto; a guarda o completa; controladores, filtro e interceptadores o leem. É o que, no worker, o roteador
 * neutro monta a cada pedido.
 */
import { AsyncLocalStorage } from 'node:async_hooks';
import { createParamDecorator } from '@nestjs/common';
import type { User } from 'petshop-shared-api';
import type { DataContext, PetshopBackend, PetshopData } from 'petshop-backend-domain';
import type { Caller, Server, Translator } from 'petshop-backend-resources';

/** O estado de um pedido. */
export class RequestState {
  #user: User | null = null;
  #data: PetshopData;

  constructor(
    readonly i18n: Translator,
    readonly backend: PetshopBackend,
    readonly server: Server,
  ) {
    this.#data = backend.open(this.#context(null));
  }

  #context(user: User | null): DataContext {
    return { locale: this.i18n.locale, today: () => this.server.today(), now: () => this.server.now(), user };
  }

  /** Usuário autenticado; `null` nas rotas públicas. */
  get user(): User | null {
    return this.#user;
  }

  /** Os dados no contexto do pedido (idioma, relógio, usuário). */
  get data(): PetshopData {
    return this.#data;
  }

  /** A guarda autenticou: reabre os dados com o usuário no contexto. */
  authenticate(user: User): void {
    this.#user = user;
    this.#data = this.backend.open(this.#context(user));
  }

  /** Quem chama os serviços do núcleo (rotas autenticadas). */
  caller(): Caller {
    if (!this.#user) throw new Error('rota sem usuário: falta a guarda de sessão');
    return { data: this.#data, user: this.#user };
  }
}

const storage = new AsyncLocalStorage<RequestState>();

/** Acesso ao contexto do pedido corrente. */
export const RequestContext = {
  run<T>(state: RequestState, work: () => T): T {
    return storage.run(state, work);
  },
  /** O estado do pedido corrente; fora de um pedido, erro. */
  current(): RequestState {
    const state = storage.getStore();
    if (!state) throw new Error('fora de um pedido (falta o RequestContextMiddleware)');
    return state;
  },
  /** O estado do pedido corrente, se houver. */
  find(): RequestState | undefined {
    return storage.getStore();
  },
};

/** Parâmetro de controlador: quem chama (`{ data, user }`) no contexto do pedido. */
export const CurrentCaller = createParamDecorator((): Caller => RequestContext.current().caller());

/** Parâmetro de controlador: os dados no contexto do pedido (rotas públicas). */
export const CurrentData = createParamDecorator((): PetshopData => RequestContext.current().data);
