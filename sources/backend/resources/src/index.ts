/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os recursos do servidor do pet shop: as ações (Resources), a sessão do servidor, o roteador neutro (Request →
 * Response) e as mensagens da API. Os dados (contexto, repositórios, semente) estão em petshop-backend-domain.
 */
export { createApi, ROUTES, type HandleOptions, type PetshopApi } from './router';
export { Server, userOfToken, type ServerOptions, type Task } from './server';
export { compile, type CompiledRoute, type Ctx, type Route } from './route';
export * from './rest/params';

export { HttpError, badRequest, failure, json, notFound } from './http';

// :: API por ações: a sessão do servidor, a infraestrutura dos Resources e os assuntos convertidos
export { ServerSession, type ServerClock, type SessionHeaders } from './rest/server-session';
export {
  actionRoute,
  BAD_FORM,
  BAD_JSON,
  fail,
  fillFromRequest,
  formBody,
  lenientBody,
  objectBody,
  pathId,
  responseOf,
  serverSessionOf,
  type Resource,
  type ResourceClass,
  type ResourceDeps,
} from './rest/resource';
export * from './resources/session/index';
export * from './resources/units/index';
export * from './resources/files/index';
export * from './resources/demo/index';
export * from './resources/campaigns/index';
export * from './resources/reports/index';
export * from './resources/schedule/index';
export * from './resources/sales/index';
export * from './resources/cash/index';
export * from './resources/customers/index';
export * from './resources/pets/index';
export * from './resources/catalog/index';
export * from './resources/stock/index';
export * from './resources/suppliers/index';

// :: Mensagens da API (também para a suíte de testes)
export { money, msg, negotiate, Translator, type MessageKey, type Msg } from './i18n/i18n';
export { ptBR, type Messages } from './i18n/messages/pt-BR';


// :: Ajudantes comuns sobre os repositórios
export * as sharedData from './resources/shared-data';
