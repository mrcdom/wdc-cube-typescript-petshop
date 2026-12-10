/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Erro da API: corpo `{ code, message }` com o estado HTTP.
 */

/** Corpo de erro devolvido pela API. */
export interface ApiErrorBody {
  /** Código estável (`credenciais`, `conflito`...). */
  code: string;
  /** Mensagem para o usuário, em português. */
  message: string;
}

/** Falha de uma chamada à API. */
export class ApiError extends Error {
  /** Estado HTTP (0 sem resposta). */
  readonly status: number;
  /** Código do corpo de erro. */
  readonly code: string;

  constructor(status: number, body: ApiErrorBody) {
    super(body.message);
    this.name = 'ApiError';
    this.status = status;
    this.code = body.code;
  }
}
