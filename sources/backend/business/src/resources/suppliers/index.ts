/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `suppliers` subject on the server: the supplier and purchase order action implementations (the listeners installed at the server's boot, and the routes the worker's router uses).
 */
import type { ApiImpl } from '../../rest/api-impl';
import { PurchaseOrderCreateImpl } from './PurchaseOrderCreateImpl';
import { PurchaseOrderQueryImpl } from './PurchaseOrderQueryImpl';
import { PurchaseOrderUpdateImpl } from './PurchaseOrderUpdateImpl';
import { SupplierCreateImpl } from './SupplierCreateImpl';
import { SupplierDeleteImpl } from './SupplierDeleteImpl';
import { SupplierGetImpl } from './SupplierGetImpl';
import { SupplierQueryImpl } from './SupplierQueryImpl';
import { SupplierUpdateImpl } from './SupplierUpdateImpl';

export {
  PurchaseOrderCreateImpl,
  PurchaseOrderQueryImpl,
  PurchaseOrderUpdateImpl,
  SupplierCreateImpl,
  SupplierDeleteImpl,
  SupplierGetImpl,
  SupplierQueryImpl,
  SupplierUpdateImpl,
};

/** The subject's implementations, in the router's lookup order. */
export const SUPPLIER_API: readonly ApiImpl[] = [
  new SupplierQueryImpl(),
  new SupplierGetImpl(),
  new SupplierCreateImpl(),
  new SupplierUpdateImpl(),
  new SupplierDeleteImpl(),
  new PurchaseOrderQueryImpl(),
  new PurchaseOrderCreateImpl(),
  new PurchaseOrderUpdateImpl(),
];
