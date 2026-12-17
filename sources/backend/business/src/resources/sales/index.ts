/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `sales` subject on the server: the implementations for sales, POS, payment and receipt (the table the worker router
 * uses).
 */
import type { ApiImpl } from '../../rest/api-impl';
import { PaymentAuthorizeImpl } from './PaymentAuthorizeImpl';
import { SaleCreateImpl } from './SaleCreateImpl';
import { SaleExportImpl } from './SaleExportImpl';
import { SaleGetImpl } from './SaleGetImpl';
import { SaleQueryImpl } from './SaleQueryImpl';
import { SaleReceiptGetImpl } from './SaleReceiptGetImpl';
import { SaleUpdateImpl } from './SaleUpdateImpl';

export { PaymentAuthorizeImpl, SaleCreateImpl, SaleExportImpl, SaleGetImpl, SaleQueryImpl, SaleReceiptGetImpl, SaleUpdateImpl };

/** The subject's implementations, in the router's lookup order (the same as the old routes). */
export const SALE_API: readonly ApiImpl[] = [
  new SaleQueryImpl(),
  new SaleExportImpl(),
  new SaleCreateImpl(),
  new SaleGetImpl(),
  new SaleUpdateImpl(),
  new PaymentAuthorizeImpl(),
  new SaleReceiptGetImpl(),
];
