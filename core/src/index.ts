/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Núcleo dos backends do pet shop: o roteador neutro, o contexto de dados, os critérios e repositórios (interfaces),
 * as linhas guardadas e a visão por idioma, a semente determinística e as mensagens da API.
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

// :: Dados
export type { DataContext } from './data/context';
export * from './data/criteria';
export type * from './data/repositories';
export {
  DEFAULT_CONFIG,
  type DemoConfig,
  type DemoControl,
  type DemoState,
  type FileStore,
  type PetshopBackend,
  type PetshopData,
  type StoredBlob,
} from './data/petshop-data';
export {
  COLLECTION_NAMES,
  keyOf,
  stockKey,
  type CollectionName,
  type Collections,
  type FileRecord,
  type Key,
  type PasswordRecord,
  type SeedData,
} from './data/schema';
export { columnOf, DEFAULT_LOCALE, delocalize, localize, localizedValue, TRANSLATABLE, type WithTranslations } from './data/localized';

// :: Semente
export { generate, INACTIVE_AFTER_DAYS, SEED, SEED_VERSION, situationFrom } from './seed/index';
export { UNITS } from './seed/units';
export { USERS } from './seed/users';
export { cashOf, expectedCash, totalOf } from './seed/sales';
export { openHours } from './seed/schedule';

// :: Idiomas e utilitários (também para a suíte de testes)
export { LOCALES, money, msg, negotiate, Translator, type Locale, type MessageKey, type Msg } from './i18n/i18n';
export { ptBR, type Messages } from './i18n/messages/pt-BR';
export * as dates from './util/dates';
export * as text from './util/text';


// :: Ajudantes comuns sobre os repositórios
export * as sharedData from './resources/shared-data';
