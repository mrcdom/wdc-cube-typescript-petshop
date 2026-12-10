/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/loja/vendas` (Vendas): filtros, a página da grade, os totais e a exportação.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { formatMoney, pageCount, PAYMENT_METHODS, type PaymentMethod, type SortTerm } from '../../../../domain/index';
import { DEFAULT_SALES_SORT, SALES_PAGE_SIZE, type SaleLine } from './sales-table';
import type { PeriodPickerScope } from '../../../../components/period-picker/period-picker.scope';
import { PAYMENT_METHOD_OPTIONS, SALE_PERIOD_LABELS, type SalePeriod } from './sales.vocab';

/** Opção do filtro de vendedor. */
export interface SellerOption {
  /** Id do usuário. */
  id: number;
  /** Nome. */
  label: string;
}

/** Pedido da grade: ordem e página (a página a partir de 1). */
export interface SalesGridRequest {
  sort: SortTerm[];
  page: number;
}

/** Tela de vendas (`/loja/vendas`). */
@Observable
export class SalesScope extends Scope {
  @observe() title = 'Vendas';
  /** Período (do endereço). */
  @observe() period: SalePeriod = '7d';
  /** O seletor de período (componente na forma mínima: o período é desta tela). */
  @observe() periodPicker?: PeriodPickerScope;
  /** Vendedor (do endereço). */
  @observe() seller?: number;
  /** Forma (do endereço). */
  @observe() method?: PaymentMethod;
  /** Página, a partir de 1 (do endereço). */
  @observe() page = 1;
  /** Ordem (do endereço); vazia = a padrão. */
  @observe() sort: SortTerm[] = [];
  /** Vendedores da unidade. */
  @observe() sellers: SellerOption[] = [];

  /** As vendas da página. */
  @observe() rows: SaleLine[] = [];
  /** Quantas vendas a consulta tem. */
  @observe() total = 0;
  /** Soma das pagas da consulta, em centavos. */
  @observe() sum = 0;
  @observe() loading = false;
  /** Falha da última carga (com "tentar de novo"). */
  @observe() error?: string;
  /** Exportação em andamento. */
  @observe() exporting = false;
  /** Aviso da última exportação (ex.: linhas a mais que o teto). */
  @observe() exportNote = '';

  onSelectSeller = Scope.ASYNC_ACTION_NUMBER;
  onSelectMethod = Scope.ASYNC_ACTION_NUMBER;
  /** A grade pediu outra ordem ou página. */
  onGridRequest = Scope.ASYNC_ACTION_ONE<SalesGridRequest>();
  /** Página escolhida no navegador de páginas (a partir de 1). */
  onSelectPage = Scope.ASYNC_ACTION_NUMBER;
  onOpenSale = Scope.ASYNC_ACTION_NUMBER;
  onExportCsv = Scope.ASYNC_ACTION;
  onRetry = Scope.ASYNC_ACTION;

  /** Linhas por página. */
  get pageSize(): number {
    return SALES_PAGE_SIZE;
  }

  /** Quantas páginas há. */
  get pageCount(): number {
    return pageCount(this.total, SALES_PAGE_SIZE);
  }

  /** A ordem em vigor (a do endereço, ou a padrão), para a grade mostrar. */
  get effectiveSort(): readonly SortTerm[] {
    return this.sort.length ? this.sort : DEFAULT_SALES_SORT;
  }

  /** Rótulo do período. */
  get periodLabel(): string {
    return SALE_PERIOD_LABELS[this.period];
  }

  /** Opções do filtro de vendedor ("Todos" primeiro). */
  get sellerOptions(): string[] {
    return ['Todos os vendedores', ...this.sellers.map((seller) => seller.label)];
  }

  /** Posição do vendedor em {@link sellerOptions}. */
  get sellerIndex(): number {
    const index = this.sellers.findIndex((seller) => seller.id === this.seller);
    return index + 1;
  }

  /** Opções do filtro de forma ("Todas" primeiro). */
  get methodOptions(): string[] {
    return ['Todas as formas', ...PAYMENT_METHOD_OPTIONS];
  }

  /** Posição da forma em {@link methodOptions}. */
  get methodIndex(): number {
    return this.method ? PAYMENT_METHODS.indexOf(this.method) + 1 : 0;
  }

  /** Resumo da consulta ("1.234 vendas · R$ 98.765,43 recebidos"). */
  get summaryLabel(): string {
    if (this.loading && !this.rows.length) return 'Carregando…';
    const count = this.total === 1 ? '1 venda' : `${this.total.toLocaleString('pt-BR')} vendas`;
    return `${count} · ${formatMoney(this.sum)} recebidos`;
  }
}
