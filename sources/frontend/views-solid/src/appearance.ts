/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Aplicar a aparência é da plataforma: a apresentação decide e guarda (`settings/appearance`); aqui ela vira
 * atributos e variáveis do documento (`data-theme`, `data-density`, fonte, idioma) e escolhe o idioma da
 * interface (`I18n`). "O do sistema" acompanha o
 * `prefers-color-scheme` enquanto estiver escolhido.
 */
import { createSignal } from 'solid-js';
import { I18n } from 'petshop-frontend-presentation/i18n';
import { AppearanceService, readAppearance, type Appearance } from 'petshop-frontend-presentation/settings';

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
  // o idioma é escolhido na partida; trocá-lo recarrega a página, e as telas se escrevem de novo no idioma novo
  // (a preferência já está guardada quando a apresentação chama `apply`)
  if (current && appearance.locale !== current.locale) {
    location.reload();
    return;
  }
  current = appearance;
  paint();
}

/** Na partida: aplica a guardada, instala o serviço e passa a acompanhar o tema do sistema. */
export function startAppearance(): void {
  // os idiomas do navegador decidem o idioma de quem ainda não escolheu um
  AppearanceService.INSTANCE.install(applyAppearance, navigator.languages ?? [navigator.language]);
  I18n.INSTANCE.use(readAppearance().locale);
  dark.addEventListener('change', paint);
  applyAppearance(readAppearance());
}
