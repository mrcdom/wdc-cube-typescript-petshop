/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Superfície pública da área `sales` (subcaminho do pacote).
 */
export { SalesKeys } from './sales.key';
export { SalesPresenter } from './sales.presenter';
export { SalesScope, type SalesGridRequest, type SellerOption } from './sales.scope';
export { apiFailureMessage, TASK_POLL_MS, waitTask } from './sale-tasks';
export { salesCsv, SALES_SORTABLE, type SaleLine } from './sales-table';
export { clampSalesPage, normalizeSalesSort, salesQueryOf, salesSignature, SELLER_PROFILES, sellerOptionsOf, type SalesFilter } from './sales-query';
export type { SaleItemLine } from './sale-lines';
export type { SaleDetail, SaleSummary, SalesExport, SalesPage, TaskStatus } from './sales.types';
export { PAYMENT_METHOD_LABELS, SALE_PERIODS, SALE_STATUS_LABELS, type SalePeriod, type SaleStatus } from './sales.vocab';
export { SaleDetailKeys } from './detail/sale-detail.key';
export { SaleDetailPresenter } from './detail/sale-detail.presenter';
export { SaleDetailScope } from './detail/sale-detail.scope';
