/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Erro da API: corpo `{ code, message }` (com o estado HTTP).
 */

/** Corpo de erro devolvido pela API. */
export interface ApiErrorBody {
  /** Código estável (`credenciais`, `conflito`...). */
  code: string;
  /** Mensagem para o usuário, em português. */
  message: string;
}
