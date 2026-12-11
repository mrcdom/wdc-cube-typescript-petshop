/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /suppliers/:id/purchase-orders` on the server: the purchase orders from newest to oldest, with the product names and the
 * total.
 */
import { PurchaseOrderQuery, type OrderItemRow, type OrderRow } from 'petshop-shared-api';
import { PurchaseOrderCriteria } from 'petshop-backend-domain';
import { pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { findSupplier } from './supplier_mapping';

export class PurchaseOrderQueryResource extends PurchaseOrderQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<PurchaseOrderQuery.Outcome> {
    const { data } = this.deps;
    const supplier = await findSupplier(this.deps, pathId(this.pathParams['id']));
    const orders = (await data.purchaseOrders.list(new PurchaseOrderCriteria().supplierId().eq(supplier.id))).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    );
    const result: OrderRow[] = [];
    for (const o of orders) {
      const items: OrderItemRow[] = [];
      for (const i of o.items) {
        const product = await data.products.fetchById(i.productId);
        items.push({ ...i, productName: product?.name ?? '', sku: product?.sku ?? '' });
      }
      result.push({ ...o, total: o.items.reduce((s, i) => s + i.cost * i.quantity, 0), items });
    }
    return this.outcome({ orders: result });
  }
}
