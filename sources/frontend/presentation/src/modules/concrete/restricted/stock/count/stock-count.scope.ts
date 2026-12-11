/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/stock/count`: the count of a category (with its descendants), edited in the
 * grid cell by cell, the discrepancy of each product and the summary before applying the adjustments.
 */
import { t } from '../../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import { formatQuantity } from '../../products/catalog-format';

/** A row of the count. */
export interface CountRow {
  productId: number;
  sku: string;
  productName: string;
  categoryName: string;
  /** Quantity in the system. */
  expected: number;
  /** Counted quantity (`null` = not yet counted). */
  counted: number | null;
  /** Counted − system (`null` without a count). */
  diff: number | null;
  /** The difference for display ("+3", "-2", empty without a count). */
  diffText: string;
}

/** A category to choose. */
export interface CountCategory {
  id: number;
  label: string;
  count: number;
}

/** Inventory count dialog. */
@Observable
export class StockCountScope extends Scope {
  @observe() title = t('stock.count');
  /** Counted category (from the address). */
  @observe() category?: number;
  @observe() categories: CountCategory[] = [];
  @observe() rows: CountRow[] = [];
  @observe() unitName = '';
  @observe() loading = false;
  @observe() saving = false;
  /** Failure or result of applying (stays, even if a flip fails: rule 18). */
  @observe({ kept: true }) notice?: string;

  onPickCategory = Scope.ASYNC_ACTION_NUMBER;
  /** Count of a product (`null` clears). */
  onCount = Scope.ASYNC_ACTION_TWO<number, number | null>();
  /** Marks the missing ones as counted, with the system quantity. */
  onFillExpected = Scope.ASYNC_ACTION;
  onClear = Scope.ASYNC_ACTION;
  onApply = Scope.ASYNC_ACTION;
  /** Closes the dialog (back to the stock). */
  onClose = Scope.ASYNC_ACTION;

  get categoryIndex(): number {
    return this.categories.findIndex((c) => c.id === this.category);
  }

  get countedCount(): number {
    return this.rows.filter((row) => row.counted !== null).length;
  }

  get divergent(): CountRow[] {
    return this.rows.filter((row) => row.diff !== null && row.diff !== 0);
  }

  /** "12 de 40 contados · 3 divergências (−5 unidades)". */
  get summary(): string {
    if (!this.rows.length) return this.category === undefined ? t('stock.counting.chooseCategory') : t('stock.counting.empty');
    const divergent = this.divergent;
    const net = divergent.reduce((sum, row) => sum + row.diff!, 0);
    const sign = net > 0 ? '+' : '';
    const parts = [t('stock.counting.counted', { counted: formatQuantity(this.countedCount), total: formatQuantity(this.rows.length) })];
    parts.push(t('stock.counting.divergences', { count: divergent.length }));
    if (divergent.length) parts.push(t('stock.counting.balance', { value: `${sign}${formatQuantity(net)}` }));
    return parts.join(' · ');
  }

  get canApply(): boolean {
    return !this.saving && this.divergent.length > 0;
  }
}
