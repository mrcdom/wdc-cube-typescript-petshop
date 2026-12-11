/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Cálculos puros da tela de vendas: a consulta, a assinatura da lista em mãos, a ordem aceita, a
 * página válida e os vendedores da unidade. Nada aqui muda o scope: o presenter recebe o valor e o põe.
 */
import type { PaymentMethod, SortTerm } from 'petshop-shared-api';
import { DEFAULT_SALES_SORT, SALES_PAGE_SIZE, SALES_SORTABLE } from './sales-table';
import type { SellerOption } from './sales.scope';
import type { SalesQuery, Seller } from './sales.types';

/** Perfis que aparecem como vendedor. */
export const SELLER_PROFILES: readonly string[] = ['manager', 'receptionist', 'cashier'];

/** O que a tela filtra (os campos do scope que vão à consulta). */
export interface SalesFilter {
  readonly period: string;
  readonly seller?: number | undefined;
  readonly method?: PaymentMethod | undefined;
  /** Página, a partir de 1. */
  readonly page: number;
  readonly sort: readonly SortTerm[];
}

/** A consulta à API para o filtro na unidade. */
export function salesQueryOf(unitId: number, filter: SalesFilter): SalesQuery {
  const { period, seller, method, page, sort } = filter;
  return { unitId, period, sellerId: seller, method, page: page - 1, size: SALES_PAGE_SIZE, sort };
}

/** O que identifica a lista em mãos (unidade, filtro e o dia, de que os períodos dependem). */
export function salesSignature(unitId: number, filter: SalesFilter, day: string): string {
  const { period, seller, method, page, sort } = filter;
  return JSON.stringify([unitId, period, seller, method, page, sort, day]);
}

/** A ordem pedida pela grade, só com colunas ordenáveis; a padrão vira vazia (fora do endereço). */
export function normalizeSalesSort(sort: readonly SortTerm[]): SortTerm[] {
  const allowed: readonly string[] = SALES_SORTABLE;
  const terms = sort.filter((term) => allowed.includes(term.field)).slice(0, 2);
  return JSON.stringify(terms) === JSON.stringify(DEFAULT_SALES_SORT) ? [] : terms;
}

/** A página pedida, inteira entre 1 e `pageCount`. */
export function clampSalesPage(page: number, pageCount: number): number {
  return Math.min(Math.max(1, Math.trunc(page) || 1), pageCount);
}

/** Os vendedores da unidade, em ordem de nome (`compare` é a do idioma). */
export function sellerOptionsOf(users: readonly Seller[], unitId: number, compare: (a: string, b: string) => number): SellerOption[] {
  return users
    .filter((user) => SELLER_PROFILES.includes(user.profile) && user.unitIds.includes(unitId))
    .map((user) => ({ id: user.id, label: user.name }))
    .sort((a, b) => compare(a.label, b.label));
}
