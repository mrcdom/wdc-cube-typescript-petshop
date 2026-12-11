/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `DELETE /suppliers/:id` on the server: only without products and without purchase orders. 204.
 */
import { SupplierDelete } from 'petshop-shared-api';
import { ProductCriteria, PurchaseOrderCriteria, SupplierCriteria } from 'petshop-backend-domain';
import { fail, pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { findSupplier } from './supplier_mapping';

export class SupplierDeleteResource extends SupplierDelete {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<SupplierDelete.Outcome> {
    const { repo } = this.deps;
    const supplier = await findSupplier(this.deps, pathId(this.pathParams['id']));
    // prettier-ignore
    const products = await repo.products.count(new ProductCriteria()
      .supplierId().eq(supplier.id));
    // prettier-ignore
    const orders = await repo.purchaseOrders.count(new PurchaseOrderCriteria()
      .supplierId().eq(supplier.id));
    if (products > 0 || orders > 0) throw fail(SupplierDelete.Errors.InUse, 'catalog.supplierInUse');

    await repo.suppliers.delete(new SupplierCriteria().supplierId().eq(supplier.id));
    return this.outcome({}, 204);
  }
}
