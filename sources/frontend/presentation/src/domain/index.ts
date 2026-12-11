/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * O vocabulário que várias telas leem: os tipos da API (`petshop-shared-api`, reexportado; `Session` é a sessão do
 * usuário, `UserSession`), o nome do perfil, a paginação, a formatação e as guardas do endereço.
 */
export * from 'petshop-shared-api';
export type { UserSession as Session } from 'petshop-shared-api';
export * from './errors';
export * from './format';
export * from './paging';
export * from './rows';
export * from './session';
export * from './url-guards';
