/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Language of the API responses. The client asks through the `Accept-Language` header; the API answers in
 * pt-BR (base), en-US or it-IT. Its own catalog (the API does not depend on the presentation for this).
 *
 * Errors carry a {@link Msg} (key + values), not the text: the server translates it when building the
 * response, in the request language. This way the helpers that do not receive the context (validation, query)
 * can keep doing without it.
 */
import MessageFormat, { type MessageFunction } from '@messageformat/core';
import { enUS } from './messages/en-US';
import { itIT } from './messages/it-IT';
import { ptBR, type Messages } from './messages/pt-BR';

import { LOCALES, type Locale } from 'petshop-backend-domain';

/** Supported languages (the list is the data's, in petshop-backend-domain); the first is the default. */
export { LOCALES, type Locale };

const CATALOGS: Record<Locale, Messages> = { 'pt-BR': ptBR, 'en-US': enUS, 'it-IT': itIT };

/** Dotted keys down to the text leaves. */
type Leaves<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];

/** Message key (`sales.noItems`). */
export type MessageKey = Leaves<Messages>;

/** Field name for the validation messages (a key of the `fields` catalog). */
export type FieldLabel = keyof Messages['fields'];

/** A message value: a message inside another (the field name) is translated first. */
export type MessageValue = string | number | Msg | Money;

/** A message to translate. */
export interface Msg {
  readonly key: MessageKey;
  readonly values?: Readonly<Record<string, MessageValue>> | undefined;
}

/** Cents to write as currency in the response language. */
export interface Money {
  readonly cents: number;
}

/** Builds a message. */
export const msg = (key: MessageKey, values?: Record<string, MessageValue>): Msg => ({ key, values });

/** Cents as a message value. */
export const money = (cents: number): Money => ({ cents });

/**
 * The language from the `Accept-Language` header, by order of preference (and `q` weight) and by primary
 * language: `en`, `en-GB` → en-US; `it` → it-IT; `pt`, `pt-PT` → pt-BR. Absent or unknown: en-US
 * (the demo's audience is international; it is also the language of the data's default columns).
 */
export function negotiate(header: string | null | undefined): Locale {
  const ranges = (header ?? '')
    .split(',')
    .map((part, index) => {
      const [tag = '', ...params] = part.trim().split(';');
      const q = params.map((p) => /^\s*q=([\d.]+)\s*$/.exec(p)).find(Boolean);
      return { tag: tag.trim().toLowerCase(), q: q ? Number(q[1]) : 1, index };
    })
    .filter((r) => r.tag && r.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index);
  for (const { tag } of ranges) {
    const exact = LOCALES.find((l) => l.toLowerCase() === tag);
    if (exact) return exact;
    const language = tag.split('-')[0];
    const byLanguage = LOCALES.find((l) => l.slice(0, 2).toLowerCase() === language);
    if (byLanguage) return byLanguage;
  }
  return 'en-US';
}

/** Translator for a language (one per language, cached). */
export class Translator {
  static readonly #all = new Map<Locale, Translator>();

  /** The language's translator. */
  static of(locale: Locale): Translator {
    let found = Translator.#all.get(locale);
    if (!found) Translator.#all.set(locale, (found = new Translator(locale)));
    return found;
  }

  readonly #mf: MessageFormat;
  readonly #compiled = new Map<string, MessageFunction<'string'>>();
  readonly #money: Intl.NumberFormat;

  private constructor(readonly locale: Locale) {
    this.#mf = new MessageFormat(locale);
    this.#money = new Intl.NumberFormat(locale, { style: 'currency', currency: 'BRL', currencyDisplay: 'narrowSymbol' });
  }

  /** The text of the message (or of the key, with the values). */
  t(message: Msg | MessageKey, values?: Record<string, MessageValue>): string {
    const { key, values: given } = typeof message === 'string' ? { key: message, values } : message;
    let fn = this.#compiled.get(key);
    if (!fn) {
      fn = this.#mf.compile(lookup(CATALOGS[this.locale], key) ?? lookup(ptBR, key) ?? key);
      this.#compiled.set(key, fn);
    }
    const plain: Record<string, string | number> = {};
    for (const [name, value] of Object.entries(given ?? {})) plain[name] = this.#value(value);
    return fn(plain);
  }

  /** The field name in the language. */
  field(label: FieldLabel): string {
    return this.t(`fields.${label}`);
  }

  /** Cents as currency (reais) in the language's notation: "R$ 1.234,50", "R$1,234.50". */
  money(cents: number): string {
    return this.#money.format(cents / 100);
  }

  /** ISO date and time (`YYYY-MM-DDTHH:MM`) in the language's notation (`04/12/2026 11:30`, `12/04/2026 11:30`). */
  dateTime(iso: string): string {
    const match = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}:\d{2}))?/.exec(iso);
    if (!match) return iso;
    const date = new Intl.DateTimeFormat(this.locale, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(
      new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12)),
    );
    return match[4] ? `${date} ${match[4]}` : date;
  }

  /** Just the date. */
  date(iso: string): string {
    return this.dateTime(iso.slice(0, 10));
  }

  #value(value: MessageValue): string | number {
    if (typeof value === 'string' || typeof value === 'number') return value;
    if ('cents' in value) return this.money(value.cents);
    return this.t(value);
  }
}

function lookup(catalog: unknown, key: string): string | undefined {
  // the 1st segment is the group; in `fields`, the rest is the whole field name
  const [group, ...rest] = key.split('.');
  let node = (catalog as Record<string, unknown>)[group!];
  const path = group === 'fields' ? [rest.join('.')] : rest;
  for (const part of path) {
    if (typeof node !== 'object' || node === null) return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === 'string' ? node : undefined;
}
