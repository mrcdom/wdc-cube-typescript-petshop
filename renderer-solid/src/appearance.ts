/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Aplicar a aparência é da plataforma: a apresentação decide e guarda (`settings/appearance`); aqui ela vira
 * atributos e variáveis do documento (`data-theme`, `data-density`, fonte, idioma). "O do sistema" acompanha o
 * `prefers-color-scheme` enquanto estiver escolhido.
 */
import { createSignal } from 'solid-js';
import { AppearanceService, readAppearance, type Appearance } from 'petshop-presentation/settings';

/** Idioma dos componentes (o `I18nProvider` do Kobalte, na raiz, o lê). */
const [locale, setLocale] = createSignal('pt-BR');
export { locale };

const dark = window.matchMedia('(prefers-color-scheme: dark)');
let current: Appearance | undefined;

function paint(): void {
  if (!current) return;
  const root = document.documentElement;
  const isDark = current.theme === 'escuro' || (current.theme === 'sistema' && dark.matches);
  root.dataset['theme'] = isDark ? 'dark' : 'light';
  if (current.density === 'compacta') root.dataset['density'] = 'compact';
  else delete root.dataset['density'];
  if (current.fontSize) root.style.setProperty('--font-size', `${current.fontSize}px`);
  else root.style.removeProperty('--font-size');
  // a primeira família é a do tema: não sobrepõe
  if (current.fontFamily.startsWith("'Inter'")) root.style.removeProperty('--font');
  else root.style.setProperty('--font', current.fontFamily);
  root.lang = current.locale;
  setLocale(current.locale);
}

/** Aplica a aparência dada. */
export function applyAppearance(appearance: Appearance): void {
  current = appearance;
  paint();
}

/** Na partida: aplica a guardada, instala o serviço e passa a acompanhar o tema do sistema. */
export function startAppearance(): void {
  AppearanceService.INSTANCE.install(applyAppearance);
  dark.addEventListener('change', paint);
  applyAppearance(readAppearance());
}
