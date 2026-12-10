/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * A base das ações. Uma ação (`UserUpdate`, `SessionCreate`...) é uma classe que declara a sua rota e os perfis
 * (estáticos), recebe os parâmetros por métodos fluentes e sabe converter a resposta no seu `Outcome`:
 *
 *   const { user } = await new UserUpdate().id(7).fields({ name: 'Ana' }).run(session);
 *
 * A mesma classe é a base do servidor: `UserUpdateResource extends UserUpdate` (no núcleo) sobrescreve `run` para
 * agir sobre os dados em vez de ir à rede, e o worker e o Nest usam a rota, os perfis e `encode` dela.
 *
 * Os parâmetros ficam em três sacos públicos — `pathParams`, `queryParams` e `body` — que os métodos fluentes
 * preenchem. No cliente, os valores chegam tipados (números, objetos); no servidor, o roteador preenche os mesmos
 * sacos com o que veio no pedido (texto do caminho e da consulta, o corpo JSON como veio), e o Resource valida.
 */
import { HttpClient } from './http/HttpClient';
import type {
  RestAccept,
  RestOutcome,
  RestProfiles,
  RestReply,
  RestRequest,
  RestResponse,
  RestRoute,
  Session,
} from './rest_types';

/** Valor de um parâmetro da consulta (`undefined` não vai; lista repete o nome). */
export type QueryValue = string | number | boolean | undefined | readonly (string | number)[];

/** Os campos próprios de um Outcome (sem `status` e `elapsedMs`). */
export type OutcomeFields<O extends RestOutcome> = Omit<O, keyof RestOutcome>;

/** A classe de uma ação (o que o roteador do worker e o Nest leem dela). */
export interface RestActionClass<A extends RestAction = RestAction> {
  readonly name: string;
  readonly route: RestRoute;
  readonly profiles: RestProfiles | undefined;
  readonly accept: RestAccept;
  readonly simulated: boolean;
  readonly prototype: A;
}

const clock = (): number => (globalThis as { performance?: { now(): number } }).performance?.now() ?? Date.now();

/** Base de toda ação. `O` é o Outcome da ação. */
export abstract class RestAction<O extends RestOutcome = RestOutcome> {
  /** Método e caminho (`/usuarios/:id`). Toda ação declara a sua. */
  declare static readonly route: RestRoute;
  /** Quem pode chamar: perfis, `'public'` (sem sessão) ou ausente (qualquer sessão). */
  static readonly profiles: RestProfiles | undefined = undefined;
  /** Como a resposta é lida no cliente. */
  static readonly accept: RestAccept = 'json';
  /**
   * Sofre a latência e as falhas simuladas da demonstração (`/_demo/config`) no servidor. As imagens e os controles
   * da demonstração não sofrem.
   */
  static readonly simulated: boolean = true;

  /** Parâmetros do caminho (`:id`). */
  readonly pathParams: Record<string, string | number | undefined> = {};
  /** Parâmetros da consulta (`?busca=...`). */
  readonly queryParams: Record<string, QueryValue> = {};
  /** Corpo do pedido (JSON ou `FormData`). */
  body: unknown = undefined;

  /** Quando a ação foi criada: no servidor, o início da execução (o `elapsedMs` do Outcome). */
  readonly #started = clock();

  /** A classe da ação (rota, perfis, aceite). */
  get definition(): RestActionClass<this> {
    return this.constructor as unknown as RestActionClass<this>;
  }

  /** O pedido montado: caminho preenchido, consulta, corpo e o tipo de resposta esperado. */
  request(): RestRequest {
    const { route, accept, name } = this.definition;
    const path = route.path.replace(/:([a-zA-Z]+)/g, (_, param: string) => {
      const value = this.pathParams[param];
      if (value === undefined || value === '') throw new Error(`${name}: falta o parâmetro de caminho "${param}"`);
      return encodeURIComponent(String(value));
    });
    const query: string[] = [];
    for (const [key, value] of Object.entries(this.queryParams)) {
      if (value === undefined) continue;
      for (const item of Array.isArray(value) ? value : [value]) query.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(item))}`);
    }
    return {
      method: route.method,
      path: query.length ? `${path}?${query.join('&')}` : path,
      ...(this.body !== undefined && { body: this.body }),
      accept,
    };
  }

  /**
   * O endereço absoluto do pedido (base da sessão ou do `HttpClient` + caminho + consulta). Serve às ações que o
   * navegador busca sozinho (`<img src>`, link de download): ver `RestUrlAction`.
   */
  url(session: Session): string {
    return `${session.baseUrl ?? HttpClient.INSTANCE.baseUrl}${this.request().path}`;
  }

  /**
   * Executa: no cliente, envia pelo `HttpClient.INSTANCE` e devolve o Outcome; falha é lançada como `RestError`.
   * No servidor, o Resource sobrescreve (recebe a `ServerSession`).
   */
  async run(session: Session): Promise<O> {
    const reply = await HttpClient.INSTANCE.send(this.request(), session);
    return this.decode(reply);
  }

  /** Cliente: a resposta de sucesso → o Outcome (o corpo e os cabeçalhos viram campos). */
  protected abstract decode(reply: RestReply): O;

  /** Servidor: o Outcome → a resposta (o inverso de `decode`). */
  abstract encode(outcome: O): RestResponse;

  // :: Ajudantes para as ações

  /** Preenche um campo do corpo JSON (os métodos fluentes que montam o corpo campo a campo). */
  protected bodyField(name: string, value: unknown): this {
    if (typeof this.body !== 'object' || this.body === null) this.body = {};
    (this.body as Record<string, unknown>)[name] = value;
    return this;
  }

  /**
   * Anexa um arquivo ao corpo `multipart/form-data` (o corpo vira `FormData`; o `HttpClient` o envia como está). No
   * servidor, o Resource recebe o mesmo `FormData` em `body`, no worker e no Nest (`formBody`).
   */
  protected fileField(name: string, content: Blob, fileName?: string): this {
    if (!(this.body instanceof FormData)) this.body = new FormData();
    (this.body as FormData).append(name, content, fileName);
    return this;
  }

  /** Um campo de texto no corpo `multipart/form-data`. */
  protected formField(name: string, value: string): this {
    if (!(this.body instanceof FormData)) this.body = new FormData();
    (this.body as FormData).append(name, value);
    return this;
  }

  /** Cliente: o Outcome com os campos dados e o estado e o tempo da resposta. */
  protected decoded(reply: RestReply, fields: OutcomeFields<O>): O {
    return { ...fields, status: reply.status, elapsedMs: reply.elapsedMs } as O;
  }

  /** Servidor: o Outcome com os campos dados, o estado e o tempo desde a criação da ação. */
  protected outcome(fields: OutcomeFields<O>, status = 200): O {
    return { ...fields, status, elapsedMs: Math.round(clock() - this.#started) } as O;
  }
}

/**
 * Ação que o cliente não executa: só monta o endereço (`url(session)`) para o navegador buscar — imagem num
 * `<img src>`, arquivo num link. No servidor é uma ação como as outras: o Resource devolve um `RestBinary`.
 *
 * O `<img>` não manda cabeçalhos: o endereço não leva o token. Por isso estas ações são públicas
 * (`profiles = 'public'`), como as imagens e os arquivos de hoje; o idioma também não vai (o que a imagem mostra
 * não depende dele).
 */
export abstract class RestUrlAction<O extends RestOutcome = RestOutcome> extends RestAction<O> {
  static override readonly profiles: RestProfiles | undefined = 'public';
  static override readonly accept: RestAccept = 'binary';
  static override readonly simulated: boolean = false;

  /** Não se executa no cliente: use `url(session)`. */
  override async run(_session: Session): Promise<O> {
    throw new Error(`${this.definition.name}: ação de endereço; use url(session)`);
  }

  protected override decode(_reply: RestReply): O {
    throw new Error(`${this.definition.name}: ação de endereço; use url(session)`);
  }
}
