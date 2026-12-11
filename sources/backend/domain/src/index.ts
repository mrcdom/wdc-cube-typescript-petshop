/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The domain of the pet shop backends: what describes and stores the data, without HTTP. The data context, the
 * criteria and repositories (interfaces), the stored rows and the per-language view, the backend interface and the
 * deterministic seed.
 */

// :: Data
export { LOCALES, type Locale } from './locale';
export type { RepoContext } from './repo/context';
export * from './repo/criteria';
export type * from './repo/repositories';
export {
  DEFAULT_CONFIG,
  type DemoConfig,
  type DemoControl,
  type DemoState,
  type FileStore,
  type PetshopBackend,
  type PetshopRepo,
  type StoredBlob,
} from './repo/petshop-repo';
export { COLLECTION_NAMES, keyOf, stockKey, type CollectionName, type Collections, type Key, type SeedData } from './repo/schema';
export type { FileRecord } from './repo/file_record/file_record';
export type { PasswordRecord } from './repo/password/password_record';
export { columnOf, DEFAULT_LOCALE, delocalize, localize, localizedValue, TRANSLATABLE, type WithTranslations } from './repo/localized';

// :: Seed
export { generate, INACTIVE_AFTER_DAYS, SEED, SEED_VERSION, situationFrom } from './seed/index';
export { UNITS } from './seed/units';
export { USERS } from './seed/users';
export { cashOf, expectedCash, totalOf } from './seed/sales';
export { openHours } from './seed/schedule';

// :: Utilities (also for the resources and the test suite)
export * as dates from './util/dates';
export * as random from './util/random';
export * as text from './util/text';
