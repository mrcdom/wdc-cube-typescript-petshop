/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /suppliers/:id/purchase-orders` on the server: the purchase orders from newest to oldest, with the product names and the
 * total.
 */
import { PurchaseOrderQuery, type OrderItemRow, type OrderRow } from 'petshop-shared-api';
import { fetchAll, ProductCriteria, PurchaseOrderCriteria } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-framework-domain';
import { pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { findSupplier } from './supplier_mapping';

export class PurchaseOrderQueryResource extends PurchaseOrderQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<PurchaseOrderQuery.Outcome> {
    const { repo } = this.deps;
    const supplier = await findSupplier(this.deps, pathId(this.pathParams['id']));
    const orders = (await repo.purchaseOrders.list(new PurchaseOrderCriteria().supplierId().eq(supplier.id))).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    );
    // the orders' products in one query
    const PV = ProjectionValues.INSTANCE;
    const ids = [...new Set(orders.flatMap((o) => o.items.map((i) => i.productId)))];
    const ordered = new ProductCriteria().productId().in(ids).withProjection({ id: PV.i64, name: PV.str, sku: PV.str });
    const products = new Map((ids.length > 0 ? await fetchAll(repo.products, ordered) : []).map((p) => [p.id!, p]));
    const result: OrderRow[] = [];
    for (const o of orders) {
      const items: OrderItemRow[] = [];
      for (const i of o.items) {
        const product = products.get(i.productId);
        items.push({ ...i, productName: product?.name ?? '', sku: product?.sku ?? '' });
      }
      result.push({ ...o, total: o.items.reduce((s, i) => s + i.cost * i.quantity, 0), items });
    }
    return this.outcome({ orders: result });
  }
}
