/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The pet shop server resources: the actions (Resources), the server session, the neutral router (Request →
 * Response) and the API messages. The data (context, repositories) and the business rules live in
 * petshop-backend-domain; the demo data in petshop-backend-seed.
 */
export { createApi, ROUTES, type HandleOptions, type PetshopApi } from './router';
export { Server, userOfToken, type ServerOptions, type Task } from './server';
export { compile, type CompiledRoute, type Ctx, type Route } from './route';
export * from './rest/params';

export { HttpError, badRequest, failure, json, notFound } from './http';

// :: Action-based API: the server session, the implementations (`ApiImpl`), the Resources infrastructure and the subjects
export { ServerSession, type ServerClock, type SessionHeaders } from './rest/server-session';
export { ApiImpl, type ImplementedAction, type OutcomeOf } from './rest/api-impl';
export { installServerApi, SERVER_API } from './server-api';
export { randomSecret, ServerSecret, type SecretSource } from './rest/server-secret';
export {
  actionRoute,
  BAD_FORM,
  BAD_JSON,
  fail,
  fillFromRequest,
  readsTextBody,
  responseOf,
  serverSessionOf,
  type ActionInput,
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

// :: API messages (also for the test suite)
export { money, msg, negotiate, Translator, type MessageKey, type Msg } from './i18n/i18n';
export { ptBR, type Messages } from './i18n/messages/pt-BR';

// :: Common helpers over the repositories
export * as sharedData from './resources/shared-data';
