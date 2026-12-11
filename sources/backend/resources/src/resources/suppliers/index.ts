/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `suppliers` subject on the server: the supplier and purchase order Resources (the table the worker router uses).
 */
import type { ResourceClass } from '../../rest/resource';
import { PurchaseOrderCreateResource } from './PurchaseOrderCreateResource';
import { PurchaseOrderQueryResource } from './PurchaseOrderQueryResource';
import { PurchaseOrderUpdateResource } from './PurchaseOrderUpdateResource';
import { SupplierCreateResource } from './SupplierCreateResource';
import { SupplierDeleteResource } from './SupplierDeleteResource';
import { SupplierGetResource } from './SupplierGetResource';
import { SupplierQueryResource } from './SupplierQueryResource';
import { SupplierUpdateResource } from './SupplierUpdateResource';

export {
  PurchaseOrderCreateResource,
  PurchaseOrderQueryResource,
  PurchaseOrderUpdateResource,
  SupplierCreateResource,
  SupplierDeleteResource,
  SupplierGetResource,
  SupplierQueryResource,
  SupplierUpdateResource,
};

/** The subject's Resources, in the router's lookup order. */
export const SUPPLIER_RESOURCES: readonly ResourceClass[] = [
  SupplierQueryResource,
  SupplierGetResource,
  SupplierCreateResource,
  SupplierUpdateResource,
  SupplierDeleteResource,
  PurchaseOrderQueryResource,
  PurchaseOrderCreateResource,
  PurchaseOrderUpdateResource,
];
