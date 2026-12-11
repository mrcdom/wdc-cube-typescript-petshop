/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Internationalization of the presentation: whoever writes text for the screen (presenters, scopes, the domain and the views)
 * asks `I18n` for it by the catalog key. The messages are ICU MessageFormat (plural, select, numbers), compiled
 * by `@messageformat/core` (MIT); numbers, currency and dates come from `Intl` in the current language.
 *
 * The language is chosen at startup (the renderer reads the Appearance and calls `use`) and does not change with the application
 * running: switching reloads the page, and each presenter writes its texts again in the new language. That way no scope
 * needs to keep a key instead of text, and the presentation tests keep seeing the finished text.
 */
import MessageFormat, { type MessageFunction } from '@messageformat/core';
import { enUS } from './messages/en-US';
import { itIT } from './messages/it-IT';
import { ptBR, type Messages } from './messages/pt-BR';

/** Interface languages, in the picker's order (the first one is the default). */
export const LOCALES = ['pt-BR', 'en-US', 'it-IT'] as const;
/** Interface language. */
export type Locale = (typeof LOCALES)[number];
/** Name of each language in itself (not translated: whoever cannot read the current language finds their own). */
export const LOCALE_NAMES: Record<Locale, string> = { 'pt-BR': 'Português (Brasil)', 'en-US': 'English (US)', 'it-IT': 'Italiano' };

const CATALOGS: Record<Locale, Messages> = { 'pt-BR': ptBR, 'en-US': enUS, 'it-IT': itIT };

/** Paths `a.b.c` of the leaves of a catalog. */
type Paths<T> = { [K in keyof T & string]: T[K] extends string ? K : `${K}.${Paths<T[K]>}` }[keyof T & string];
/** Message key (checked by the compiler against the base catalog, pt-BR). */
export type MessageKey = Paths<Messages>;
/** Values of a message (`{count}`, `{name}`...). */
export type MessageValues = Record<string, unknown>;

/** The store's currency: prices are in reais in any language; only the writing changes. */
const CURRENCY = 'BRL';

/** The translator and the formatters of the current language. */
export class I18n {
  static readonly INSTANCE = new I18n();

  #locale: Locale = 'pt-BR';
  #mf = new MessageFormat<'string'>('pt');
  #compiled = new Map<string, MessageFunction<'string'>>();
  #numbers = new Map<string, Intl.NumberFormat>();
  #collator = new Intl.Collator('pt-BR');

  /** The current language. */
  get locale(): Locale {
    return this.#locale;
  }

  /** Chooses the language (at startup; an unknown one falls back to the default). */
  use(locale: string): void {
    const next = (LOCALES as readonly string[]).includes(locale) ? (locale as Locale) : LOCALES[0];
    if (next === this.#locale) return;
    this.#locale = next;
    this.#mf = new MessageFormat<'string'>(next.slice(0, 2));
    this.#compiled.clear();
    this.#numbers.clear();
    this.#collator = new Intl.Collator(next);
  }

  /** The key's text, with the values; a key missing in the language falls back to pt-BR, and lastly to the key itself. */
  t(key: MessageKey, values?: MessageValues): string {
    let fn = this.#compiled.get(key);
    if (!fn) {
      const source = lookup(CATALOGS[this.#locale], key) ?? lookup(ptBR, key) ?? key;
      fn = this.#mf.compile(source);
      this.#compiled.set(key, fn);
    }
    return fn(values ?? {});
  }

  /** Number in the current language. */
  number(value: number, options?: Intl.NumberFormatOptions): string {
    const id = options ? JSON.stringify(options) : '';
    let format = this.#numbers.get(id);
    if (!format) {
      format = new Intl.NumberFormat(this.#locale, options);
      this.#numbers.set(id, format);
    }
    return format.format(value);
  }

  /** Cents as currency (reais), written the language's way: "R$ 1.234,50", "R$1,234.50", "1.234,50 R$" (the R$ symbol in every language). */
  money(cents: number): string {
    return this.number(cents / 100, { style: 'currency', currency: CURRENCY, currencyDisplay: 'narrowSymbol' });
  }

  /** ISO date (`YYYY-MM-DD...`) in the language's short form (04/12/2026, 12/04/2026); empty, ''. */
  date(iso: string | null | undefined, options: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric' }): string {
    const match = iso ? /^(\d{4})-(\d{2})-(\d{2})/.exec(iso) : null;
    if (!match) return '';
    // local noon: far from the daylight saving time switches
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12);
    return new Intl.DateTimeFormat(this.#locale, options).format(date);
  }

  /** Compares texts in the language's order (sorting lists by name). */
  compare(a: string, b: string): number {
    return this.#collator.compare(a, b);
  }
}

function lookup(catalog: unknown, key: string): string | undefined {
  let node = catalog;
  for (const part of key.split('.')) {
    if (typeof node !== 'object' || node === null) return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === 'string' ? node : undefined;
}

/** Shortcut: the key's text in the current language. */
export const t = (key: MessageKey, values?: MessageValues): string => I18n.INSTANCE.t(key, values);
