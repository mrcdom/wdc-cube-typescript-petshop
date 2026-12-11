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

// :: Business rules and reference data
export { CUSTOMER_SITUATIONS, INACTIVE_AFTER_DAYS, situationFrom } from './rules/customer/customer_situation';
export { inAudience, parseAudience, type Audience } from './rules/campaign/campaign_audience';
export { CATEGORY_PROFILE, SERVICE_CATEGORIES, serviceCategories } from './rules/schedule/service_categories';
export { workUnitOf } from './rules/schedule/work_unit';
export { openHours } from './rules/schedule/open_hours';
export { cashOf, totalOf } from './rules/sale/sale_totals';
export { expectedCash } from './rules/cash_register/expected_cash';
export { TAG_LABELS } from './rules/catalog/tag_labels';
export { hueOf, initialsOf } from './rules/user/user_avatar';
export { same, textKey, tx, type Text } from './repo/translated_text';

// :: Seed (moves to its own package)
export { generate, SEED, SEED_VERSION } from './seed/index';
export { UNITS } from './seed/units';
export { USERS } from './seed/users';

// :: Utilities (also for the resources and the test suite)
export * as dates from './util/dates';
export * as random from './util/random';
export * as text from './util/text';
