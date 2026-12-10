/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Superfície pública da área `settings` (subcaminho do pacote).
 */
export {
  APPEARANCE_KEY,
  appearanceLabels,
  AppearanceService,
  DEFAULT_APPEARANCE,
  DENSITIES,
  FONT_FAMILIES,
  FONT_SIZES,
  LOCALES,
  preferredLocale,
  readAppearance,
  THEMES,
  writeAppearance,
  type Appearance,
} from './appearance';
export {
  ApiSectionScope,
  AppearanceSectionScope,
  DayRowScope,
  HoursSectionScope,
  SettingsSectionScope,
  UnitSectionScope,
  UsersSectionScope,
  type UserRow,
} from './section.scope';
export { SettingsApi, type DemoConfig, type DemoState, type UserDraft } from './settings.api';
export { SETTINGS_SECTIONS, SettingsKeys, type SettingsSection } from './settings.key';
export { SettingsPresenter } from './settings.presenter';
export { SettingsScope, type SectionOption } from './settings.scope';
export { SettingsUserKeys } from './user/settings-user.key';
export { SettingsUserPresenter } from './user/settings-user.presenter';
export { SettingsUserScope, type UnitCheck } from './user/settings-user.scope';
