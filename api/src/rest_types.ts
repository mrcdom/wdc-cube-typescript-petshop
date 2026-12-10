/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O que é comum a toda a API: a sessão de quem chama (`Session`), o resultado de uma ação (`RestOutcome`), o erro
 * estruturado (`RestError` e as suas definições), arquivos (`RestBinary` no servidor, `RestFile` no cliente),
 * paginação, ordenação e tarefas lentas. Cada assunto tem o seu `xxx_types.ts`; cada ação, o seu `namespace`.
 */

// :: Pedido

/** Métodos HTTP usados pela API. */
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/** Rota de uma ação: método e caminho com parâmetros (`/usuarios/:id`), relativo à base da API. */
export interface RestRoute {
  readonly method: HttpMethod;
  readonly path: string;
}

/**
 * Quem pode chamar uma ação: uma lista de perfis, ou `'public'` (sem sessão). Ausente: qualquer sessão aberta.
 * O cliente não usa; o worker e o Nest aplicam (401 `sessao`, 403 `acesso`).
 */
export type RestProfiles = readonly string[] | 'public';

/** Como a resposta de sucesso é lida: JSON (padrão), texto (recibo em HTML) ou arquivo (`RestFile`). */
export type RestAccept = 'json' | 'text' | 'binary';

/**
 * O necessário para executar uma ação: o token de acesso, o idioma (as mensagens de erro e os documentos vêm
 * nele) e, se não for a padrão do `HttpClient`, a base da API. O `HttpClient` a converte em cabeçalhos. No
 * servidor, a `ServerSession` do núcleo estende esta com o usuário já validado e o relógio.
 */
export interface Session {
  /** Token de acesso (`Authorization: Bearer`); ausente nas ações públicas (entrar, recuperar a senha). */
  readonly token?: string | undefined;
  /** Idioma (`Accept-Language`): `pt-BR`, `en-US`, `it-IT`. */
  readonly locale?: string | undefined;
  /** Base da API (`/api`, `https://.../api`); ausente: a do `HttpClient`. */
  readonly baseUrl?: string | undefined;
}

/** O pedido montado por uma ação, pronto para o `HttpClient`. */
export interface RestRequest {
  readonly method: HttpMethod;
  /** Caminho já preenchido e com a consulta (`/usuarios/7`, `/tutores?busca=ana`). */
  readonly path: string;
  /** Corpo: JSON (qualquer valor) ou `FormData` (envio de arquivos). */
  readonly body?: unknown;
  readonly accept: RestAccept;
}

// :: Resposta

/**
 * O que toda ação devolve: o estado HTTP e o tempo gasto (no cliente, ida e volta; no servidor, a execução). Cada
 * ação estende com os seus campos (`UserGet.Outcome.user`), inclusive o que a API manda em cabeçalho, já convertido:
 * o apresentador nunca lê cabeçalho HTTP.
 */
export interface RestOutcome {
  /** Estado HTTP (200, 201, 204...). */
  status: number;
  /** Tempo gasto, em ms. */
  elapsedMs: number;
}

/** A resposta de sucesso como o cliente a recebe (o `HttpClient` a entrega à ação, que a converte no Outcome). */
export interface RestReply {
  status: number;
  /** Cabeçalhos, com o nome em minúsculas. */
  headers: Readonly<Record<string, string>>;
  /** JSON lido (ou `undefined` em 204), texto, ou `RestFile` (conforme `RestAccept`). */
  body: unknown;
  elapsedMs: number;
}

/** A resposta que o servidor escreve para um Outcome (a ação a monta em `encode`; o worker e o Nest a escrevem). */
export interface RestResponse {
  status: number;
  /** Cabeçalhos extras (campos do Outcome que viajam em cabeçalho). */
  headers?: Record<string, string>;
  /** JSON, ou `RestBinary` (arquivo); ausente = sem corpo. */
  body?: unknown;
}

/** Arquivo que o servidor entrega (CSV, recibo, anexo, imagem): o worker e o Nest o escrevem como está. */
export interface RestBinary {
  readonly bytes: Uint8Array | string;
  readonly contentType: string;
  /** Nome sugerido (`Content-Disposition: attachment`); ausente = exibido no lugar. */
  readonly fileName?: string | undefined;
  /** Pode ficar em cache (imagens geradas). */
  readonly cache?: boolean | undefined;
}

/** É um `RestBinary`? (o servidor decide assim entre JSON e arquivo) */
export function isRestBinary(value: unknown): value is RestBinary {
  return typeof value === 'object' && value !== null && 'bytes' in value && 'contentType' in value;
}

/** Arquivo como o cliente o recebe (ação com `accept = 'binary'`). */
export interface RestFile {
  readonly content: Blob;
  readonly contentType: string;
  readonly fileName?: string | undefined;
}

// :: Erros

/** Corpo de erro devolvido pela API: `{ code, message, reason? }` com o estado HTTP. */
export interface RestErrorBody {
  /** Código estável e genérico (`credenciais`, `conflito`...). */
  code: string;
  /** Mensagem para a pessoa, no idioma do pedido. */
  message: string;
  /**
   * Identificador específico do erro declarado (`users.login_taken`), quando o servidor lançou um erro com
   * `reason`. Opcional: quem só lê `code` não muda.
   */
  reason?: string | undefined;
}

/**
 * Definição estruturada de um erro: o estado HTTP, o código genérico e, nos erros declarados por um assunto ou
 * ação, a `reason` (identificador específico, `users.login_taken`). Declarada como constante no assunto
 * (`UnitErrors.UserNotFound`) ou na ação (`UserCreate.Errors.LoginTaken`), e usada dos dois lados: o servidor
 * lança com ela (`fail(def, chave)`: a resposta leva a `reason`), o cliente pergunta `error.is(def)`.
 *
 * `is` compara pela `reason` quando a definição tem uma; senão, por estado e código (os erros genéricos de
 * `RestErrors`, que valem para qualquer erro daquele tipo).
 */
export class RestErrorDef {
  constructor(
    readonly status: number,
    readonly code: string,
    /** Identificador específico (`assunto.caso`, em minúsculas com `_`); ausente nos erros genéricos. */
    readonly reason?: string | undefined,
    /** Para quem lê o código: quando acontece. */
    readonly description = '',
  ) {}

  /** O erro é desta definição? (aceita qualquer valor: serve direto no `catch`) */
  is(error: unknown): error is RestError {
    if (!(error instanceof RestError) || error.status !== this.status || error.code !== this.code) return false;
    return this.reason === undefined || error.reason === this.reason;
  }

  /** Um `RestError` desta definição, com a mensagem já pronta (no idioma da sessão). */
  error(message: string): RestError {
    return new RestError(this.status, { code: this.code, message, reason: this.reason }, this);
  }
}

/** Declara um erro estruturado (`reason` nos erros de assunto e de ação). */
export function restError(status: number, code: string, reason?: string, description?: string): RestErrorDef {
  return new RestErrorDef(status, code, reason, description);
}

/**
 * Falha de uma ação, lançada por `run`: de negócio (o servidor respondeu 4xx/5xx com `{ code, message }`) ou de
 * rede (estado 0, código `rede`). A mensagem já está no idioma da sessão e serve para mostrar à pessoa.
 */
export class RestError extends Error {
  /** Estado HTTP (0: sem resposta). */
  readonly status: number;
  /** Código do corpo de erro. */
  readonly code: string;
  /** Identificador específico, se o servidor mandou. */
  readonly reason: string | undefined;
  /** A definição com que foi criado, quando se sabe (no servidor; no cliente, ver `is`). */
  readonly definition: RestErrorDef | undefined;

  constructor(status: number, body: RestErrorBody, definition?: RestErrorDef) {
    super(body.message);
    this.name = 'RestError';
    this.status = status;
    this.code = body.code;
    this.reason = body.reason;
    this.definition = definition;
  }

  /** É da definição dada (mesmo estado e código)? */
  is(definition: RestErrorDef): boolean {
    return definition.is(this);
  }

  /** O corpo da resposta de erro. */
  toBody(): RestErrorBody {
    return { code: this.code, message: this.message, ...(this.reason !== undefined && { reason: this.reason }) };
  }
}

/** Os erros comuns a toda a API (os que qualquer ação pode receber). */
export const RestErrors = {
  /** Pedido malformado: JSON inválido, parâmetro fora do formato. */
  BadRequest: restError(400, 'pedido', undefined, 'pedido malformado (JSON, parâmetro)'),
  /** Sem sessão, ou sessão vencida. */
  Session: restError(401, 'sessao', undefined, 'sem sessão ou sessão vencida'),
  /** O perfil não tem acesso, ou a unidade não é do usuário. */
  Forbidden: restError(403, 'acesso', undefined, 'perfil sem acesso ou unidade de outro usuário'),
  /** O recurso (ou a rota) não existe. */
  NotFound: restError(404, 'nao_encontrado', undefined, 'recurso ou rota inexistente'),
  /** A rota existe com outro método. */
  Method: restError(405, 'metodo', undefined, 'rota existe com outro método'),
  /** Conflito com o estado dos dados (duplicado, situação que não permite). */
  Conflict: restError(409, 'conflito', undefined, 'conflito com o estado dos dados'),
  /** Campo inválido. */
  Validation: restError(422, 'validacao', undefined, 'campo inválido'),
  /** Falha inesperada do servidor. */
  Internal: restError(500, 'interno', undefined, 'falha inesperada do servidor'),
  /** Falha simulada da demonstração (`/_demo/config`). */
  Simulated: restError(500, 'falha_simulada', undefined, 'falha simulada da demonstração'),
  /** A unidade pedida não existe. */
  UnitMissing: restError(400, 'pedido', 'request.unit_missing', 'unidade inexistente'),
  /** A unidade pedida não é do usuário. */
  NotYourUnit: restError(403, 'acesso', 'request.not_your_unit', 'unidade de outro usuário'),
  /** Sem resposta do servidor (rede). Só o cliente produz. */
  Network: restError(0, 'rede', undefined, 'sem resposta do servidor'),
} as const;

// :: Listas

/** Linhas por página aceitas pela API (a primeira é o padrão). */
export const PAGE_SIZES = [25, 50, 100] as const;

/** Linhas por página. */
export type PageSize = (typeof PAGE_SIZES)[number];

/** Um termo de ordenação. */
export interface SortTerm {
  /** Campo (nome do recurso na API). */
  field: string;
  /** Decrescente. */
  desc: boolean;
}

/** Resposta paginada da API: `page` a partir de 0. */
export interface Page<T> {
  /** Itens da página. */
  items: T[];
  /** Total de itens que atendem aos filtros. */
  total: number;
  /** Página, a partir de 0. */
  page: number;
  /** Itens por página. */
  size: number;
}

// :: Tarefas lentas

/** Andamento de uma tarefa lenta do servidor (`/tarefas/:id`). */
export interface TaskStatus<T = unknown> {
  id: number;
  kind: string;
  /** De 0 a 1. */
  progress: number;
  done: boolean;
  /** Resultado, quando terminou bem. */
  result?: T;
  /** Mensagem de falha, quando a tarefa terminou com erro. */
  error?: string;
}

/** Resposta de quem inicia uma tarefa lenta (202). */
export interface TaskStarted {
  taskId: number;
}
