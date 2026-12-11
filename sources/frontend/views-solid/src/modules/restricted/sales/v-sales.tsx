/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Sales: filters (period, salesperson, payment method), server-paginated grid, CSV export and the sale
 * detail in a dialog, with the receipt.
 */
import type { ViewFactory } from 'wdc-cube-solid';
import { SaleDetailScope, SalesScope } from 'petshop-frontend-presentation/sales';
import { SalesView } from './v-sales/v-sales';
import { SaleDetailView } from './v-sales/v-sale-detail';
import './sales.css';

export { SalesView } from './v-sales/v-sales';
export { SaleDetailView } from './v-sales/v-sale-detail';

/** Registers the sales views. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(SalesScope, SalesView);
  rv(SaleDetailScope, SaleDetailView);
}
