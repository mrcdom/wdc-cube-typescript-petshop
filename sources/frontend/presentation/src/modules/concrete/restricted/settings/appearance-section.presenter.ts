/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Seção das Configurações: aparência (preferência local, sem servidor).
 */
import { untracked } from 'wdc-cube';
import { t } from '../../../../i18n/i18n';
import {
  appearanceLabels,
  AppearanceService,
  DEFAULT_APPEARANCE,
  FONT_FAMILIES,
  FONT_SIZES,
  LOCALES,
  DENSITIES,
  readAppearance,
  THEMES,
  writeAppearance,
  type Appearance,
} from './appearance';
import { AppearanceSectionScope } from './section.scope';
import type { SettingsPresenter } from './settings.presenter';
import { SectionPresenter } from './section.presenter';

/** Aparência: preferência local, sem servidor. */
export class AppearanceSection extends SectionPresenter<AppearanceSectionScope> {
  constructor(owner: SettingsPresenter) {
    super(owner, () => new AppearanceSectionScope());
  }

  protected override bind(scope: AppearanceSectionScope): void {
    const labels = appearanceLabels();
    scope.themeOptions = labels.theme;
    scope.densityOptions = labels.density;
    scope.fontSizeOptions = labels.fontSize;
    scope.fontFamilyOptions = labels.fontFamily;
    scope.localeOptions = labels.locale;
    this.show(readAppearance(), scope);
    scope.onSyncTheme = (index) => untracked(() => (scope.themeIndex = index));
    scope.onSyncDensity = (index) => untracked(() => (scope.densityIndex = index));
    scope.onSyncFontSize = (index) => untracked(() => (scope.fontSizeIndex = index));
    scope.onSyncFontFamily = (index) => untracked(() => (scope.fontFamilyIndex = index));
    scope.onSyncLocale = (index) => untracked(() => (scope.localeIndex = index));
    scope.onApply = this.action(async () => this.apply(this.chosen()));
    scope.onReset = this.action(async () => {
      this.show(DEFAULT_APPEARANCE, this.scope);
      this.apply(DEFAULT_APPEARANCE);
    });
  }

  /** Nada a pedir ao servidor: a preferência é lida na criação. */
  override activate(): void {
    this.scope.ready = true;
  }

  protected fetch(): Promise<unknown> {
    return Promise.resolve(readAppearance());
  }

  protected fill(data: unknown): void {
    this.show(data as Appearance, this.scope);
  }

  private show(appearance: Appearance, scope: AppearanceSectionScope): void {
    scope.themeIndex = THEMES.indexOf(appearance.theme);
    scope.densityIndex = DENSITIES.indexOf(appearance.density);
    scope.fontSizeIndex = FONT_SIZES.indexOf(appearance.fontSize);
    scope.fontFamilyIndex = FONT_FAMILIES.indexOf(appearance.fontFamily);
    scope.localeIndex = LOCALES.indexOf(appearance.locale);
  }

  private chosen(): Appearance {
    const s = this.scope;
    const d = DEFAULT_APPEARANCE;
    return {
      theme: THEMES[s.themeIndex] ?? d.theme,
      density: DENSITIES[s.densityIndex] ?? d.density,
      fontSize: FONT_SIZES[s.fontSizeIndex] ?? d.fontSize,
      fontFamily: FONT_FAMILIES[s.fontFamilyIndex] ?? d.fontFamily,
      locale: LOCALES[s.localeIndex] ?? d.locale,
    };
  }

  private apply(appearance: Appearance): void {
    writeAppearance(appearance);
    this.say(t('settings.appearance.applied'));
    AppearanceService.INSTANCE.apply(appearance);
  }
}
