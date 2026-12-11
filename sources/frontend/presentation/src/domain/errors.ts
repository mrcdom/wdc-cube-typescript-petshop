/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Erro da API: corpo `{ code, message }` com o estado HTTP. É o `RestError` de `petshop-shared-api` (o que as ações lançam);
 * `ApiError` é o nome antigo, mantido enquanto houver assunto não convertido. Código novo: `RestError` e
 * `error.is(Acao.Errors.Xxx)`.
 */
export { RestError as ApiError, RestError, RestErrors, type RestErrorBody } from 'petshop-shared-api';
