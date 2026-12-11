/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Internacionalização da apresentação: quem escreve texto para a tela (presenters, scopes, o domínio e as views)
 * pede ao `I18n` pela chave do catálogo. As mensagens são ICU MessageFormat (plural, select, números), compiladas
 * pelo `@messageformat/core` (MIT); números, moeda e datas vêm do `Intl` no idioma atual.
 *
 * O idioma é escolhido na partida (o renderer lê a Aparência e chama `use`) e não muda com a aplicação de pé: a
 * troca recarrega a página, e cada presenter escreve seus textos de novo no idioma novo. Assim nenhum scope
 * precisa guardar chave em vez de texto, e os testes da apresentação continuam vendo o texto pronto.
 */
import MessageFormat, { type MessageFunction } from '@messageformat/core';
import { enUS } from './messages/en-US';
import { itIT } from './messages/it-IT';
import { ptBR, type Messages } from './messages/pt-BR';

/** Idiomas da interface, na ordem do seletor (o primeiro é o padrão). */
export const LOCALES = ['pt-BR', 'en-US', 'it-IT'] as const;
/** Idioma da interface. */
export type Locale = (typeof LOCALES)[number];
/** Nome de cada idioma nele mesmo (não se traduz: quem não lê a língua atual acha a sua). */
export const LOCALE_NAMES: Record<Locale, string> = { 'pt-BR': 'Português (Brasil)', 'en-US': 'English (US)', 'it-IT': 'Italiano' };

const CATALOGS: Record<Locale, Messages> = { 'pt-BR': ptBR, 'en-US': enUS, 'it-IT': itIT };

/** Caminhos `a.b.c` das folhas de um catálogo. */
type Paths<T> = { [K in keyof T & string]: T[K] extends string ? K : `${K}.${Paths<T[K]>}` }[keyof T & string];
/** Chave de mensagem (verificada pelo compilador contra o catálogo base, pt-BR). */
export type MessageKey = Paths<Messages>;
/** Valores de uma mensagem (`{count}`, `{name}`...). */
export type MessageValues = Record<string, unknown>;

/** A moeda da loja: os preços são em reais em qualquer idioma; muda só a escrita. */
const CURRENCY = 'BRL';

/** O tradutor e os formatadores do idioma atual. */
export class I18n {
  static readonly INSTANCE = new I18n();

  #locale: Locale = 'pt-BR';
  #mf = new MessageFormat<'string'>('pt');
  #compiled = new Map<string, MessageFunction<'string'>>();
  #numbers = new Map<string, Intl.NumberFormat>();
  #collator = new Intl.Collator('pt-BR');

  /** O idioma atual. */
  get locale(): Locale {
    return this.#locale;
  }

  /** Escolhe o idioma (na partida; desconhecido volta ao padrão). */
  use(locale: string): void {
    const next = (LOCALES as readonly string[]).includes(locale) ? (locale as Locale) : LOCALES[0];
    if (next === this.#locale) return;
    this.#locale = next;
    this.#mf = new MessageFormat<'string'>(next.slice(0, 2));
    this.#compiled.clear();
    this.#numbers.clear();
    this.#collator = new Intl.Collator(next);
  }

  /** O texto da chave, com os valores; uma chave que falte no idioma cai no pt-BR, e por último na própria chave. */
  t(key: MessageKey, values?: MessageValues): string {
    let fn = this.#compiled.get(key);
    if (!fn) {
      const source = lookup(CATALOGS[this.#locale], key) ?? lookup(ptBR, key) ?? key;
      fn = this.#mf.compile(source);
      this.#compiled.set(key, fn);
    }
    return fn(values ?? {});
  }

  /** Número no idioma atual. */
  number(value: number, options?: Intl.NumberFormatOptions): string {
    const id = options ? JSON.stringify(options) : '';
    let format = this.#numbers.get(id);
    if (!format) {
      format = new Intl.NumberFormat(this.#locale, options);
      this.#numbers.set(id, format);
    }
    return format.format(value);
  }

  /** Centavos como moeda (reais), na escrita do idioma: "R$ 1.234,50", "R$1,234.50", "1.234,50 R$" (o símbolo R$ em todo idioma). */
  money(cents: number): string {
    return this.number(cents / 100, { style: 'currency', currency: CURRENCY, currencyDisplay: 'narrowSymbol' });
  }

  /** Data ISO (`AAAA-MM-DD...`) por extenso curto do idioma (04/12/2026, 12/04/2026); vazia, ''. */
  date(iso: string | null | undefined, options: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric' }): string {
    const match = iso ? /^(\d{4})-(\d{2})-(\d{2})/.exec(iso) : null;
    if (!match) return '';
    // meio-dia local: longe das viradas de horário de verão
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12);
    return new Intl.DateTimeFormat(this.#locale, options).format(date);
  }

  /** Compara textos na ordem do idioma (ordenar listas por nome). */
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

/** Atalho: o texto da chave no idioma atual. */
export const t = (key: MessageKey, values?: MessageValues): string => I18n.INSTANCE.t(key, values);
