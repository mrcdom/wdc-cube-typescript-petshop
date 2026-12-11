/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/stock`: the unit's stock, grouped by category or supplier (with the sum of the
 * tied-up value), the alerts and the totals.
 */
import { t } from '../../../../i18n/i18n';
import { Observable, observe, Scope } from 'wdc-cube';
import { formatMoney } from '../../../../domain/index';
import { formatQuantity } from '../products/catalog-format';
import type { MovementKind } from './movement/stock-movement.key';
import { STOCK_GROUPINGS, type StockGrouping } from './stock.key';
import type { StockGridRow } from './stock-table';

/** Name of each grouping. */
export const GROUPING_LABELS: Record<StockGrouping, string> = {
  get category() {
    return t('stock.groupings.category');
  },
  get supplier() {
    return t('stock.groupings.supplier');
  },
};

/** Stock screen. */
@Observable
export class StockScope extends Scope {
  @observe() loading = false;
  @observe() error?: string;
  /** Group by (from the address); without it, a flat list. */
  @observe() groupBy?: StockGrouping;
  /** Only the products below the minimum or zeroed (from the address). */
  @observe() alertsOnly = false;
  @observe() rows: StockGridRow[] = [];
  @observe() unitName = '';
  /** Total tied-up value (cents), of the whole unit. */
  @observe() totalValue = 0;
  /** Products with an alert (low or zeroed), of the whole unit. */
  @observe() alertCount = 0;
  /** Zeroed products, of the whole unit. */
  @observe() zeroCount = 0;
  /** The unit's products. */
  @observe() productCount = 0;

  /** Labels of the grouping choice (the first is "no grouping"). */
  readonly groupingLabels = [t('stock.noGrouping'), ...STOCK_GROUPINGS.map((g) => GROUPING_LABELS[g])];

  onGroupBy = Scope.ASYNC_ACTION_ONE<StockGrouping | undefined>();
  onAlertsOnly = Scope.ASYNC_ACTION_BOOLEAN;
  /** Post a movement (product and kind). */
  onMove = Scope.ASYNC_ACTION_TWO<number, MovementKind>();
  /** Movement without a chosen product (the dialog asks for the product). */
  onNewMovement = Scope.ASYNC_ACTION;
  onCount = Scope.ASYNC_ACTION;
  onOpenProduct = Scope.ASYNC_ACTION_NUMBER;
  onRefresh = Scope.ASYNC_ACTION;

  get groupingIndex(): number {
    return this.groupBy ? STOCK_GROUPINGS.indexOf(this.groupBy) + 1 : 0;
  }

  /** The grid's grouping columns (the row field). */
  get grouping(): string[] {
    return this.groupBy === 'category' ? ['categoryName'] : this.groupBy === 'supplier' ? ['supplierName'] : [];
  }

  get totalValueLabel(): string {
    return formatMoney(this.totalValue);
  }

  get productCountLabel(): string {
    return formatQuantity(this.productCount);
  }

  get alertLabel(): string {
    return t('stock.products', { count: this.alertCount, qty: formatQuantity(this.alertCount) });
  }

  get zeroLabel(): string {
    return t('stock.products', { count: this.zeroCount, qty: formatQuantity(this.zeroCount) });
  }

  /** "Mostrando 312 de 5.000". */
  get shownLabel(): string {
    const values = { count: this.rows.length, qty: formatQuantity(this.rows.length) };
    return this.alertsOnly ? t('stock.shownAlerts', values) : t('stock.shown', values);
  }
}
