/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Núcleo dos backends do pet shop: o roteador neutro, o contexto de dados, os critérios e repositórios (interfaces),
 * as linhas guardadas e a visão por idioma, a semente determinística e as mensagens da API.
 */
export { createApi, ROUTES, type HandleOptions, type PetshopApi } from './router';
export { Server, userOfToken, type ServerOptions, type Task } from './server';
export { compile, type Caller, type CompiledRoute, type Ctx, type Route } from './route';

// :: Serviços tipados (chamados pelo roteador neutro e pelos controladores do Nest)
export * as sessionService from './services/session';
export * as unitService from './services/units';
export type { Body } from './services/units';
export { HttpError, badRequest, failure, json, notFound } from './http';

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
export { generate, SEED, SEED_VERSION, situationFrom } from './seed/index';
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
