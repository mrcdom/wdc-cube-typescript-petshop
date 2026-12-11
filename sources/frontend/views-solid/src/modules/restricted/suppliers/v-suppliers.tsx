/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Fornecedores: lista paginada, ficha (dados, contatos, pedidos) e o pedido de compra (diálogo).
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

/** Registra as views de fornecedores. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(SupplierListScope, SupplierListView);
  rv(SupplierDetailScope, SupplierDetailView);
  rv(SupplierOrderScope, SupplierOrderView);
}
