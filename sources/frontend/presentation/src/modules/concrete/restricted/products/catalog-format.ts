/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Vocabulário e leitura de valores do catálogo, comuns às telas da área (lista, ficha, estoque,
 * serviços, fornecedores): situação de estoque, dinheiro no campo de texto e consulta das grades.
 */
import { I18n, t } from '../../../../i18n/i18n';
import { formatMoney, type NumberRange, type SortTerm } from '../../../../domain/index';
import type { StockStatus } from './products.types';

/** Filtros de estoque que a lista aceita (o endereço leva o código). */
export const STOCK_FILTERS = ['ok', 'low', 'out_of_stock', 'alert'] as const;

/** Filtro de estoque. */
export type StockFilter = (typeof STOCK_FILTERS)[number];

/** Nome de cada filtro de estoque, para leitura. */
export const STOCK_FILTER_LABELS: Record<StockFilter, string> = {
  get ok() {
    return t('products.stockFilters.ok');
  },
  get low() {
    return t('products.stockFilters.low');
  },
  get out_of_stock() {
    return t('products.stockFilters.out_of_stock');
  },
  get alert() {
    return t('products.stockFilters.alert');
  },
};

/** Nome de cada situação de estoque. */
export const STOCK_STATUS_LABELS: Record<StockStatus, string> = {
  get ok() {
    return t('products.stockStatus.ok');
  },
  get low() {
    return t('products.stockStatus.low');
  },
  get out_of_stock() {
    return t('products.stockStatus.out_of_stock');
  },
};

/**
 * Centavos como o valor de um campo de dinheiro (`TextEdit` com tipo moeda), que trabalha com ponto
 * decimal: 1250 → `"12.50"`.
 */
export function centsToField(cents: number | null | undefined): string {
  return cents === null || cents === undefined ? '' : (cents / 100).toFixed(2);
}

/** O valor de um campo de dinheiro em centavos; vazio ou inválido, `undefined`. */
export function fieldToCents(text: string): number | undefined {
  const clean = text.trim().replace(/\s/g, '');
  if (!clean) return undefined;
  // o campo dá ponto decimal; colado à mão, pode vir "1.234,50"
  const normalized = clean.includes(',') ? clean.replace(/\./g, '').replace(',', '.') : clean;
  const value = Number(normalized);
  return Number.isFinite(value) && value >= 0 ? Math.round(value * 100) : undefined;
}

/** Inteiro não negativo de um campo numérico; vazio ou inválido, `undefined`. */
export function fieldToInt(text: string): number | undefined {
  const clean = text.trim();
  if (!/^-?\d{1,7}$/.test(clean)) return undefined;
  return Number(clean);
}

/** Margem sobre o preço ("38,5%"), ou vazio sem preço. */
export function formatMargin(price: number, cost: number): string {
  if (price <= 0) return '';
  const margin = ((price - cost) / price) * 100;
  return `${I18n.INSTANCE.number(margin, { maximumFractionDigits: 1, minimumFractionDigits: 1 })}%`;
}

/** Quantidade com separador de milhar ("1.234"). */
export function formatQuantity(quantity: number): string {
  return I18n.INSTANCE.number(quantity);
}

/** Limites da faixa de preço do filtro, em reais. */
export const PRICE_BOUNDS: NumberRange = { min: 0, max: 600 };

/**
 * A faixa de preço do filtro dentro dos limites; a faixa inteira (ou nenhuma, ou uma que fica toda
 * fora dos limites) é "sem filtro" (`undefined`).
 */
export function clampPrice(range: NumberRange | undefined): NumberRange | undefined {
  if (!range) return undefined;
  const min = Math.max(PRICE_BOUNDS.min, range.min);
  const max = Math.min(PRICE_BOUNDS.max, range.max);
  if (min > max || (min <= PRICE_BOUNDS.min && max >= PRICE_BOUNDS.max)) return undefined;
  return { min, max };
}

/** Faixa de preço em reais para leitura ("R$ 10,00 a R$ 80,00"). */
export function formatPriceRange(range: { min: number; max: number }): string {
  return t('format.range', { min: formatMoney(Math.round(range.min * 100)), max: formatMoney(Math.round(range.max * 100)) });
}

/** Ordenação de uma coluna, como a grade a entende (`id` = campo da API). */
export interface GridSort {
  id: string;
  desc: boolean;
}

/**
 * A consulta de uma grade no modo controlado (ordem, filtros e página, na forma comum às grades de
 * tabela, sem importar a view): quem guarda é o presenter, no endereço; a grade só pede.
 */
export interface GridQuery {
  sorting: GridSort[];
  columnFilters: { id: string; value: unknown }[];
  globalFilter: string;
  /** Página a partir de 0. */
  pageIndex: number;
  pageSize: number;
}

/** A consulta da grade para a página (a partir de 1), o tamanho e a ordem do endereço. */
export function gridQueryOf(page: number, size: number, sort: readonly SortTerm[]): GridQuery {
  return {
    sorting: sort.map((term) => ({ id: term.field, desc: term.desc })),
    columnFilters: [],
    globalFilter: '',
    pageIndex: Math.max(0, page - 1),
    pageSize: size,
  };
}

/** A ordem da grade como termos da API, só com as colunas ordenáveis. */
export function sortOfGrid(sorting: readonly GridSort[], allowed: readonly string[]): SortTerm[] {
  const terms: SortTerm[] = [];
  for (const item of sorting) {
    if (allowed.includes(item.id) && !terms.some((term) => term.field === item.id)) terms.push({ field: item.id, desc: item.desc });
  }
  return terms;
}

/** Duas ordens iguais? */
export function sameSort(a: readonly SortTerm[], b: readonly SortTerm[]): boolean {
  return a.length === b.length && a.every((term, i) => term.field === b[i]!.field && term.desc === b[i]!.desc);
}

/** EAN-13 com o dígito verificador certo (vazio vale: o EAN é opcional). */
export function isValidEan(ean: string): boolean {
  if (ean === '') return true;
  if (!/^\d{13}$/.test(ean)) return false;
  const digits = [...ean].map(Number);
  const sum = digits.slice(0, 12).reduce((total, digit, i) => total + digit * (i % 2 === 0 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10 === digits[12];
}

/** Tags digitadas ("Cães, premium") como códigos (`caes`, `premium`), sem repetidos. */
export function parseTags(text: string): string[] {
  const codes = text
    .split(/[,;]/)
    .map((part) =>
      part
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, ''),
    )
    .filter((code) => /^[a-z0-9][a-z0-9_-]{0,31}$/.test(code));
  return [...new Set(codes)];
}
