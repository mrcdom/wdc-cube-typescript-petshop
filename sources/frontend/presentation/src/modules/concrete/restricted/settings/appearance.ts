/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Aparência: preferência do LEITOR (tema claro/escuro, densidade, fonte, idioma da interface). Não vai ao endereço — um link
 * mandado a um colega abre com a preferência dele —, fica no `localStorage` e vale também depois do F5.
 *
 * A apresentação decide e guarda; aplicar é da plataforma: o renderer instala `AppearanceService.apply` (que
 * troca as variáveis do tema) e lê a preferência guardada na partida (`readAppearance`).
 */
import { LOCALE_NAMES, LOCALES, t } from '../../../../i18n/i18n';
import { readStored, writeStored } from '../../../../infra/index';

/** Temas: claro, escuro ou o do sistema operacional (o renderer acompanha `prefers-color-scheme`). */
export const THEMES = ['claro', 'escuro', 'sistema'] as const;
/** Densidade dos controles e das grades. */
export const DENSITIES = ['confortavel', 'compacta'] as const;
/** Tamanhos de fonte da interface, em px; 0 (o padrão) não muda o tamanho do tema. */
export const FONT_SIZES = [0, 12, 13, 14, 15, 16] as const;
/** Famílias de fonte da interface (a primeira é o padrão: não muda a fonte do tema). */
export const FONT_FAMILIES = [
  "'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  'Arial, Helvetica, sans-serif',
  'Verdana, Geneva, sans-serif',
  'Georgia, serif',
  '"Trebuchet MS", sans-serif',
] as const;
/** Idiomas da interface (os do `i18n`). */
export { LOCALES };

/** Nomes, para os seletores (na ordem das listas acima), no idioma atual. */
export function appearanceLabels() {
  return {
    theme: THEMES.map((theme) => t(`appearance.theme.${theme}`)),
    density: DENSITIES.map((density) => t(`appearance.density.${density}`)),
    fontSize: FONT_SIZES.map((size) => (size === 0 ? t('appearance.themeFont') : t('appearance.px', { size }))),
    fontFamily: [t('appearance.themeFamily'), 'Arial', 'Verdana', 'Georgia', 'Trebuchet'],
    locale: LOCALES.map((locale) => LOCALE_NAMES[locale]),
  };
}

/** A preferência de aparência. */
export interface Appearance {
  theme: (typeof THEMES)[number];
  density: (typeof DENSITIES)[number];
  fontSize: (typeof FONT_SIZES)[number];
  fontFamily: (typeof FONT_FAMILIES)[number];
  locale: (typeof LOCALES)[number];
}

/** Idiomas preferidos de quem usa (os do navegador, que o renderer passa ao instalar o serviço). */
let preferredLanguages: readonly string[] = [];

/**
 * O idioma de quem nunca escolheu: o primeiro idioma preferido que a interface fala (pelo idioma principal:
 * `it-CH` → italiano, `pt-PT` → português); nenhum, inglês — o público da demonstração é internacional.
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

/** A de quem não escolheu (o idioma vem do navegador: `preferredLocale`). */
export const DEFAULT_APPEARANCE: Appearance = {
  theme: 'claro',
  density: 'confortavel',
  // o padrão não muda a fonte do tema (família e tamanho)
  fontSize: 0,
  fontFamily: FONT_FAMILIES[0],
  get locale() {
    return preferredLocale();
  },
};

/** Chave no `localStorage`. */
export const APPEARANCE_KEY = 'petshop:aparencia';

const pick = <T>(list: readonly T[], value: unknown, fallback: T): T => (list.includes(value as T) ? (value as T) : fallback);

/** A preferência guardada (valores desconhecidos voltam ao padrão: o armazenamento também é entrada de fora). */
export function readAppearance(): Appearance {
  let raw: Record<string, unknown> = {};
  try {
    raw = JSON.parse(readStored('local', APPEARANCE_KEY) ?? '{}') as Record<string, unknown>;
  } catch {
    // guardado quebrado: o padrão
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

/** Guarda a preferência (a padrão apaga a chave). */
export function writeAppearance(appearance: Appearance): void {
  const same = (Object.keys(DEFAULT_APPEARANCE) as (keyof Appearance)[]).every((key) => appearance[key] === DEFAULT_APPEARANCE[key]);
  writeStored('local', APPEARANCE_KEY, same ? undefined : JSON.stringify(appearance));
}

/** Aplica a aparência: serviço da plataforma, instalado pelo renderer. */
export class AppearanceService {
  /** A instância usada pelo presenter. */
  static readonly INSTANCE = new AppearanceService();

  #apply: ((appearance: Appearance) => void) | undefined;

  /** Instala a função da plataforma (o renderer, na partida; o teste, um dublê) e os idiomas preferidos de quem usa. */
  install(apply: (appearance: Appearance) => void, languages: readonly string[] = []): void {
    this.#apply = apply;
    preferredLanguages = languages;
  }

  /** Aplica; sem função instalada, não faz nada (a preferência fica guardada para a próxima partida). */
  apply(appearance: Appearance): void {
    this.#apply?.(appearance);
  }
}
