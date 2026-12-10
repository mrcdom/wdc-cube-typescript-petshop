/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Superfície pública da área `suppliers` (subcaminho do pacote).
 */
export { SuppliersApi, type OrderItemRow, type OrderRow, type OrderStatus, type SupplierDraft, type SupplierRow } from './suppliers.api';
export * from './supplier-format';
export { SuppliersKeys } from './suppliers.key';
export { SuppliersPresenter, type SuppliersWhere } from './suppliers.presenter';
export { SuppliersScope } from './suppliers.scope';
export { SupplierListKeys } from './list/supplier-list.key';
export { SupplierListPresenter } from './list/supplier-list.presenter';
export { SUPPLIER_PAGE_SIZE, SupplierListScope } from './list/supplier-list.scope';
export { SupplierDetailKeys } from './detail/supplier-detail.key';
export { SupplierDetailPresenter } from './detail/supplier-detail.presenter';
export { SupplierDetailScope, type ContactField, type ContactRow } from './detail/supplier-detail.scope';
export { SupplierOrderKeys } from './detail/order/supplier-order.key';
export { SupplierOrderPresenter } from './detail/order/supplier-order.presenter';
export { SupplierOrderScope, type OrderItem } from './detail/order/supplier-order.scope';
