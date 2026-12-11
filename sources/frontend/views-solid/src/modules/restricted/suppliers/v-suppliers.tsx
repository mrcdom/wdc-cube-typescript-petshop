/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Suppliers: paginated list, record (data, contacts, orders) and the purchase order (dialog).
 */
import type { ViewFactory } from 'wdc-cube-solid';
import { SupplierDetailScope, SupplierListScope, SupplierOrderScope } from 'petshop-frontend-presentation/suppliers';
import { SupplierListView } from './v-suppliers/v-supplier-list';
import { SupplierDetailView } from './v-suppliers/v-supplier-detail';
import { SupplierOrderView } from './v-suppliers/v-supplier-order';
import './suppliers.css';

export { SupplierListView } from './v-suppliers/v-supplier-list';
export { SupplierDetailView } from './v-suppliers/v-supplier-detail';
export { SupplierOrderView } from './v-suppliers/v-supplier-order';

/** Registers the supplier views. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(SupplierListScope, SupplierListView);
  rv(SupplierDetailScope, SupplierDetailView);
  rv(SupplierOrderScope, SupplierOrderView);
}
