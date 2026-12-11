/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/sales` (Sales): filters, the grid page, the totals and the export.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { formatMoney, pageCount, PAYMENT_METHODS, type PaymentMethod, type SortTerm } from '../../../../domain/index';
import { DEFAULT_SALES_SORT, SALES_PAGE_SIZE, type SaleLine } from './sales-table';
import type { PeriodPickerScope } from '../../../../components/period-picker/period-picker.scope';
import { t } from '../../../../i18n/i18n';
import { paymentMethodOptions, SALE_PERIOD_LABELS, type SalePeriod } from './sales.vocab';

/** Seller filter option. */
export interface SellerOption {
  /** User id. */
  id: number;
  /** Name. */
  label: string;
}

/** Grid request: order and page (the page from 1). */
export interface SalesGridRequest {
  sort: SortTerm[];
  page: number;
}

/** Sales screen (`/store/sales`). */
@Observable
export class SalesScope extends Scope {
  @observe() title = t('sections.sales');
  /** Period (from the address). */
  @observe() period: SalePeriod = '7d';
  /** The period picker (component in the minimal shape: the period belongs to this screen). */
  @observe() periodPicker?: PeriodPickerScope;
  /** Seller (from the address). */
  @observe() seller?: number;
  /** Method (from the address). */
  @observe() method?: PaymentMethod;
  /** Page, from 1 (from the address). */
  @observe() page = 1;
  /** Order (from the address); empty = the default. */
  @observe() sort: SortTerm[] = [];
  /** The unit's sellers. */
  @observe() sellers: SellerOption[] = [];

  /** The sales of the page. */
  @observe() rows: SaleLine[] = [];
  /** How many sales the query has. */
  @observe() total = 0;
  /** Sum of the paid ones of the query, in cents. */
  @observe() sum = 0;
  @observe() loading = false;
  /** Failure of the last load (with "try again"). */
  @observe() error?: string;
  /** Export in progress. */
  @observe() exporting = false;
  /** Notice of the last export (e.g. more rows than the ceiling). */
  @observe() exportNote = '';

  onSelectSeller = Scope.ASYNC_ACTION_NUMBER;
  onSelectMethod = Scope.ASYNC_ACTION_NUMBER;
  /** The grid asked for another order or page. */
  onGridRequest = Scope.ASYNC_ACTION_ONE<SalesGridRequest>();
  /** Page chosen in the page navigator (from 1). */
  onSelectPage = Scope.ASYNC_ACTION_NUMBER;
  onOpenSale = Scope.ASYNC_ACTION_NUMBER;
  onExportCsv = Scope.ASYNC_ACTION;
  onRetry = Scope.ASYNC_ACTION;

  /** Rows per page. */
  get pageSize(): number {
    return SALES_PAGE_SIZE;
  }

  /** How many pages there are. */
  get pageCount(): number {
    return pageCount(this.total, SALES_PAGE_SIZE);
  }

  /** The order in force (the address's, or the default), for the grid to show. */
  get effectiveSort(): readonly SortTerm[] {
    return this.sort.length ? this.sort : DEFAULT_SALES_SORT;
  }

  /** Period label. */
  get periodLabel(): string {
    return SALE_PERIOD_LABELS[this.period];
  }

  /** Seller filter options ("Todos" first). */
  get sellerOptions(): string[] {
    return [t('sales.allSellers'), ...this.sellers.map((seller) => seller.label)];
  }

  /** Position of the seller in {@link sellerOptions}. */
  get sellerIndex(): number {
    const index = this.sellers.findIndex((seller) => seller.id === this.seller);
    return index + 1;
  }

  /** Method filter options ("Todas" first). */
  get methodOptions(): string[] {
    return [t('sales.allMethods'), ...paymentMethodOptions()];
  }

  /** Position of the method in {@link methodOptions}. */
  get methodIndex(): number {
    return this.method ? PAYMENT_METHODS.indexOf(this.method) + 1 : 0;
  }

  /** Query summary ("1.234 vendas · R$ 98.765,43 recebidos"). */
  get summaryLabel(): string {
    if (this.loading && !this.rows.length) return t('sales.loading');
    return t('sales.summary', { count: this.total, sum: formatMoney(this.sum) });
  }
}
