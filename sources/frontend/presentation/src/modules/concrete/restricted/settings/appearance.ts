/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Appearance: the READER's preference (light/dark theme, density, font, interface language). It does not go to the address — a link
 * sent to a colleague opens with their preference —, it stays in `localStorage` and also holds after F5.
 *
 * The presentation decides and stores; applying belongs to the platform: the renderer installs `AppearanceService.apply` (which
 * swaps the theme variables) and reads the stored preference at startup (`readAppearance`).
 */
import { LOCALE_NAMES, LOCALES, t } from '../../../../i18n/i18n';
import { readStored, writeStored } from '../../../../infra/index';

/** Themes: light, dark or the operating system's (the renderer follows `prefers-color-scheme`). */
export const THEMES = ['light', 'dark', 'system'] as const;
/** Density of the controls and the grids. */
export const DENSITIES = ['comfortable', 'compact'] as const;
/** Interface font sizes, in px; 0 (the default) does not change the theme size. */
export const FONT_SIZES = [0, 12, 13, 14, 15, 16] as const;
/** Interface font families (the first is the default: does not change the theme font). */
export const FONT_FAMILIES = [
  "'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  'Arial, Helvetica, sans-serif',
  'Verdana, Geneva, sans-serif',
  'Georgia, serif',
  '"Trebuchet MS", sans-serif',
] as const;
/** Interface languages (those of `i18n`). */
export { LOCALES };

/** Names, for the pickers (in the order of the lists above), in the current language. */
export function appearanceLabels() {
  return {
    theme: THEMES.map((theme) => t(`appearance.theme.${theme}`)),
    density: DENSITIES.map((density) => t(`appearance.density.${density}`)),
    fontSize: FONT_SIZES.map((size) => (size === 0 ? t('appearance.themeFont') : t('appearance.px', { size }))),
    fontFamily: [t('appearance.themeFamily'), 'Arial', 'Verdana', 'Georgia', 'Trebuchet'],
    locale: LOCALES.map((locale) => LOCALE_NAMES[locale]),
  };
}

/** The appearance preference. */
export interface Appearance {
  theme: (typeof THEMES)[number];
  density: (typeof DENSITIES)[number];
  fontSize: (typeof FONT_SIZES)[number];
  fontFamily: (typeof FONT_FAMILIES)[number];
  locale: (typeof LOCALES)[number];
}

/** Preferred languages of the user (the browser's, which the renderer passes when installing the service). */
let preferredLanguages: readonly string[] = [];

/**
 * The language of whoever never chose: the first preferred language the interface speaks (by the main language:
 * `it-CH` → Italian, `pt-PT` → Portuguese); none, English — the demo's audience is international.
 */
export function preferredLocale(): Appearance['locale'] {
  for (const tag of preferredLanguages) {
    const exact = LOCALES.find((locale) => locale.toLowerCase() === tag.toLowerCase());
    if (exact) return exact;
    const byLanguage = LOCALES.find((locale) => locale.slice(0, 2) === tag.slice(0, 2).toLowerCase());
    if (byLanguage) return byLanguage;
  }
  return 'en-US';
}

/** The one for whoever did not choose (the language comes from the browser: `preferredLocale`). */
export const DEFAULT_APPEARANCE: Appearance = {
  theme: 'light',
  density: 'comfortable',
  // the default does not change the theme font (family and size)
  fontSize: 0,
  fontFamily: FONT_FAMILIES[0],
  get locale() {
    return preferredLocale();
  },
};

/** Key in `localStorage`. */
export const APPEARANCE_KEY = 'petshop:appearance';

const pick = <T>(list: readonly T[], value: unknown, fallback: T): T => (list.includes(value as T) ? (value as T) : fallback);

/** The stored preference (unknown values fall back to the default: storage is outside input too). */
export function readAppearance(): Appearance {
  let raw: Record<string, unknown> = {};
  try {
    raw = JSON.parse(readStored('local', APPEARANCE_KEY) ?? '{}') as Record<string, unknown>;
  } catch {
    // broken stored value: the default
  }
  const d = DEFAULT_APPEARANCE;
  return {
    theme: pick(THEMES, raw['theme'], d.theme),
    density: pick(DENSITIES, raw['density'], d.density),
    fontSize: pick(FONT_SIZES, raw['fontSize'], d.fontSize),
    fontFamily: pick(FONT_FAMILIES, raw['fontFamily'], d.fontFamily),
    locale: pick(LOCALES, raw['locale'], d.locale),
  };
}

/** Stores the preference (the default deletes the key). */
export function writeAppearance(appearance: Appearance): void {
  const same = (Object.keys(DEFAULT_APPEARANCE) as (keyof Appearance)[]).every((key) => appearance[key] === DEFAULT_APPEARANCE[key]);
  writeStored('local', APPEARANCE_KEY, same ? undefined : JSON.stringify(appearance));
}

/** Applies the appearance: a platform service, installed by the renderer. */
export class AppearanceService {
  /** The instance used by the presenter. */
  static readonly INSTANCE = new AppearanceService();

  #apply: ((appearance: Appearance) => void) | undefined;

  /** Installs the platform function (the renderer, at startup; the test, a test double) and the user's preferred languages. */
  install(apply: (appearance: Appearance) => void, languages: readonly string[] = []): void {
    this.#apply = apply;
    preferredLanguages = languages;
  }

  /** Applies; with no function installed, does nothing (the preference stays stored for the next startup). */
  apply(appearance: Appearance): void {
    this.#apply?.(appearance);
  }
}
