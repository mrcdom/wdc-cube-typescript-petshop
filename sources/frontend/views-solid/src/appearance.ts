/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Applying the appearance is the platform's job: the presentation decides and stores it (`settings/appearance`); here it
 * becomes document attributes and variables (`data-theme`, `data-density`, font, language) and picks the interface
 * language (`I18n`). "The system's" follows
 * `prefers-color-scheme` while it is selected.
 */
import { createSignal } from 'solid-js';
import { I18n } from 'petshop-frontend-presentation/i18n';
import { AppearanceService, readAppearance, type Appearance } from 'petshop-frontend-presentation/settings';

/** Language of the components (Kobalte's `I18nProvider`, at the root, reads it). */
const [locale, setLocale] = createSignal('pt-BR');
export { locale };

const dark = window.matchMedia('(prefers-color-scheme: dark)');
let current: Appearance | undefined;

function paint(): void {
  if (!current) return;
  const root = document.documentElement;
  const isDark = current.theme === 'dark' || (current.theme === 'system' && dark.matches);
  root.dataset['theme'] = isDark ? 'dark' : 'light';
  if (current.density === 'compact') root.dataset['density'] = 'compact';
  else delete root.dataset['density'];
  if (current.fontSize) root.style.setProperty('--font-size', `${current.fontSize}px`);
  else root.style.removeProperty('--font-size');
  // the first family is the theme's: do not override it
  if (current.fontFamily.startsWith("'Inter'")) root.style.removeProperty('--font');
  else root.style.setProperty('--font', current.fontFamily);
  root.lang = current.locale;
  setLocale(current.locale);
}

/** Applies the given appearance. */
export function applyAppearance(appearance: Appearance): void {
  // the language is picked at startup; changing it reloads the page, and the screens render again in the new language
  // (the preference is already stored when the presentation calls `apply`)
  if (current && appearance.locale !== current.locale) {
    location.reload();
    return;
  }
  current = appearance;
  paint();
}

/** At startup: applies the stored one, installs the service and starts following the system theme. */
export function startAppearance(): void {
  // the browser languages decide the language of whoever has not picked one yet
  AppearanceService.INSTANCE.install(applyAppearance, navigator.languages ?? [navigator.language]);
  I18n.INSTANCE.use(readAppearance().locale);
  dark.addEventListener('change', paint);
  applyAppearance(readAppearance());
}
