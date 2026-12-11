/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * API error: body `{ code, message }` with the HTTP status. It is the `RestError` of `petshop-shared-api` (what the actions throw);
 * `ApiError` is the old name, kept while there are subjects not yet converted. New code: `RestError` and
 * `error.is(Action.Errors.Xxx)`.
 */
export { RestError as ApiError, RestError, RestErrors, type RestErrorBody } from 'petshop-shared-api';
