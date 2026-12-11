/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /suppliers/:id/purchase-orders` on the server: the purchase orders from newest to oldest, with the product names and the
 * total (one query: the row projection, the items with their product; an item whose product is gone keeps its key).
 */
import { PurchaseOrderQuery } from 'petshop-shared-api';
import { fetchAll, PurchaseOrderCriteria, PurchaseOrderOrderBy } from 'petshop-backend-domain';
import { pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { purchaseOrderRowOf, purchaseOrderRowProjection } from '../shared-data';
import { findSupplier } from './supplier_mapping';

export class PurchaseOrderQueryResource extends PurchaseOrderQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<PurchaseOrderQuery.Outcome> {
    const { repo } = this.deps;
    const supplier = await findSupplier(this.deps, pathId(this.pathParams['id']));
    const orders = await fetchAll(
      repo.purchaseOrders,
      new PurchaseOrderCriteria().supplierId().eq(supplier.id).withOrderBy(PurchaseOrderOrderBy.MOST_RECENT_FIRST).withProjection(purchaseOrderRowProjection()),
    );
    return this.outcome({ orders: orders.map(purchaseOrderRowOf) });
  }
}
