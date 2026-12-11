/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /suppliers/:id/purchase-orders` on the server: the purchase orders from newest to oldest, with the product names and the
 * total (one query: the row projection, the items with their product).
 */
import { PurchaseOrderQuery } from 'petshop-shared-api';
import { fetchAll, PurchaseOrderCriteria, PurchaseOrderOrderBy, type PetshopRepo, type PurchaseOrder } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-framework-domain';
import { pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { purchaseOrderRecordProjection, purchaseOrderRowOf, purchaseOrderRowProjection } from '../shared-data';
import { findSupplier } from './supplier_mapping';

const PV = ProjectionValues.INSTANCE;

/**
 * The items whose product is gone (deleted without sales: no foreign key) come without `product` when the projection
 * asks for more than its key (the framework drops the `RelationKey` when the joined row is missing); the API still
 * shows their product id: read again, with the key only, the orders that have such an item.
 */
async function keepProductKeys(repo: PetshopRepo, orders: readonly PurchaseOrder[]): Promise<void> {
  for (const order of orders) {
    if (order.items?.every((i) => i.product?.id != null) ?? true) continue;
    const keys = await repo.purchaseOrders.fetchById(order.id!, { id: PV.i64, items: purchaseOrderRecordProjection().items });
    order.items!.forEach((item, i) => {
      const id = keys?.items?.[i]?.product?.id;
      if (item.product?.id == null && id != null) item.product = { id };
    });
  }
}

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
    await keepProductKeys(repo, orders);
    return this.outcome({ orders: orders.map(purchaseOrderRowOf) });
  }
}
