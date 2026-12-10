/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O domínio dos backends do pet shop: o que descreve e guarda os dados, sem HTTP. O contexto de dados, os critérios
 * e repositórios (interfaces), as linhas guardadas e a visão por idioma, a interface do backend e a semente
 * determinística.
 */

// :: Dados
export { LOCALES, type Locale } from './locale';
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
  type Key,
  type SeedData,
} from './data/schema';
export type { FileRecord } from './data/file_record/file_record';
export type { PasswordRecord } from './data/password/password_record';
export { columnOf, DEFAULT_LOCALE, delocalize, localize, localizedValue, TRANSLATABLE, type WithTranslations } from './data/localized';

// :: Semente
export { generate, INACTIVE_AFTER_DAYS, SEED, SEED_VERSION, situationFrom } from './seed/index';
export { UNITS } from './seed/units';
export { USERS } from './seed/users';
export { cashOf, expectedCash, totalOf } from './seed/sales';
export { openHours } from './seed/schedule';

// :: Utilitários (também para os recursos e a suíte de testes)
export * as dates from './util/dates';
export * as random from './util/random';
export * as text from './util/text';
