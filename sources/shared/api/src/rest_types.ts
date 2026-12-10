/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O que é comum a toda a API: a sessão de quem chama (`Session`), o resultado de uma ação (`RestOutcome`), o erro
 * estruturado (`RestError` e as suas definições, em `rest_error.ts`), arquivos (`RestBinary` no servidor, `RestFile` no cliente),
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
