/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Stock: indicators, grouping and "alerts only"; client-side grid with per-column filters, groups with
 * sums, totals and per-row actions. Dialogs for movement (in, out, adjustment) and stock count.
 */
import type { ViewFactory } from 'wdc-cube-solid';
import { StockCountScope, StockMovementScope, StockScope } from 'petshop-frontend-presentation/stock';
import { DIALOG_SIZES } from '../../v-root';
import { StockView } from './v-stock/v-stock';
import { StockMovementView } from './v-stock/v-stock-movement';
import { StockCountView } from './v-stock/v-stock-count';
import '../customers/customers.css';
import './stock.css';

export { StockView } from './v-stock/v-stock';
export { StockMovementView } from './v-stock/v-stock-movement';
export { StockCountView } from './v-stock/v-stock-count';

/** Registers the stock views. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(StockScope, StockView);
  rv(StockMovementScope, StockMovementView);
  rv(StockCountScope, StockCountView);
  DIALOG_SIZES.set(StockCountScope, 'lg');
}
