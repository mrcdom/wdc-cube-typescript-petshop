/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Idioma das respostas da API. O cliente pede pelo cabeçalho `Accept-Language`; a API responde em
 * pt-BR (base), en-US ou it-IT. Catálogo próprio (a API não depende da apresentação para isso).
 *
 * Os erros carregam uma {@link Msg} (chave + valores), não o texto: o servidor traduz ao montar a
 * resposta, no idioma do pedido. Assim os ajudantes que não recebem o contexto (validação, consulta)
 * continuam sem ele.
 */
import MessageFormat, { type MessageFunction } from '@messageformat/core';
import { enUS } from './messages/en-US';
import { itIT } from './messages/it-IT';
import { ptBR, type Messages } from './messages/pt-BR';

import { LOCALES, type Locale } from 'petshop-backend-domain';

/** Idiomas atendidos (a lista é a dos dados, em petshop-backend-domain); o primeiro é o padrão. */
export { LOCALES, type Locale };

const CATALOGS: Record<Locale, Messages> = { 'pt-BR': ptBR, 'en-US': enUS, 'it-IT': itIT };

/** Chaves com ponto até as folhas de texto. */
type Leaves<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];

/** Chave de mensagem (`sales.noItems`). */
export type MessageKey = Leaves<Messages>;

/** Nome de campo das mensagens de validação (o nome em pt-BR). */
export type FieldLabel = keyof Messages['fields'];

/** Valor de uma mensagem: uma mensagem dentro de outra (nome do campo) é traduzida antes. */
export type MessageValue = string | number | Msg | Money;

/** Uma mensagem a traduzir. */
export interface Msg {
  readonly key: MessageKey;
  readonly values?: Readonly<Record<string, MessageValue>> | undefined;
}

/** Centavos a escrever como moeda no idioma da resposta. */
export interface Money {
  readonly cents: number;
}

/** Monta uma mensagem. */
export const msg = (key: MessageKey, values?: Record<string, MessageValue>): Msg => ({ key, values });

/** Centavos como valor de mensagem. */
export const money = (cents: number): Money => ({ cents });

/**
 * O idioma do cabeçalho `Accept-Language`, pela ordem de preferência (e peso `q`) e pelo idioma
 * principal: `en`, `en-GB` → en-US; `it` → it-IT; `pt`, `pt-PT` → pt-BR. Ausente ou desconhecido: en-US
 * (o público da demonstração é internacional; é também o idioma das colunas padrão dos dados).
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

/** Tradutor de um idioma (um por idioma, guardado). */
export class Translator {
  static readonly #all = new Map<Locale, Translator>();

  /** O tradutor do idioma. */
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

  /** O texto da mensagem (ou da chave, com os valores). */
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

  /** Nome do campo no idioma. */
  field(label: FieldLabel): string {
    return this.t(`fields.${label}`);
  }

  /** Centavos como moeda (reais) na escrita do idioma: "R$ 1.234,50", "R$1,234.50". */
  money(cents: number): string {
    return this.#money.format(cents / 100);
  }

  /** Data e hora ISO (`AAAA-MM-DDTHH:MM`) na escrita do idioma (`04/12/2026 11:30`, `12/04/2026 11:30`). */
  dateTime(iso: string): string {
    const match = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}:\d{2}))?/.exec(iso);
    if (!match) return iso;
    const date = new Intl.DateTimeFormat(this.locale, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(
      new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12)),
    );
    return match[4] ? `${date} ${match[4]}` : date;
  }

  /** Só a data. */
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
  // o 1º segmento é o grupo; em `fields`, o resto é o nome do campo inteiro
  const [group, ...rest] = key.split('.');
  let node = (catalog as Record<string, unknown>)[group!];
  const path = group === 'fields' ? [rest.join('.')] : rest;
  for (const part of path) {
    if (typeof node !== 'object' || node === null) return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === 'string' ? node : undefined;
}
