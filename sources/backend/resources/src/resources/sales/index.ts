/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `sales` subject on the server: the Resources for sales, POS, payment and receipt (the table the worker router
 * uses).
 */
import type { ResourceClass } from '../../rest/resource';
import { PaymentAuthorizeResource } from './PaymentAuthorizeResource';
import { SaleCreateResource } from './SaleCreateResource';
import { SaleExportResource } from './SaleExportResource';
import { SaleGetResource } from './SaleGetResource';
import { SaleQueryResource } from './SaleQueryResource';
import { SaleReceiptGetResource } from './SaleReceiptGetResource';
import { SaleUpdateResource } from './SaleUpdateResource';

export { PaymentAuthorizeResource, SaleCreateResource, SaleExportResource, SaleGetResource, SaleQueryResource, SaleReceiptGetResource, SaleUpdateResource };

/** The subject's Resources, in the router's lookup order (the same as the old routes). */
export const SALE_RESOURCES: readonly ResourceClass[] = [
  SaleQueryResource,
  SaleExportResource,
  SaleCreateResource,
  SaleGetResource,
  SaleUpdateResource,
  PaymentAuthorizeResource,
  SaleReceiptGetResource,
];
