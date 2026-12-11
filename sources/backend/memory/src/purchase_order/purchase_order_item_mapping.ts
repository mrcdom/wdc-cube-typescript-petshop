/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a purchase order's items (child table `purchase_order_items`, owned by the order: no repository of
 * its own; read through the order's projection, written by `PurchaseOrderRepositoryImpl` in cascade).
 */
import { PurchaseOrderItem, type ChildRow } from 'petshop-backend-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { ProductRepositoryImpl } from '../product/product_repository_impl';
import { PurchaseOrderRepositoryImpl } from './purchase_order_repository_impl';

export class PurchaseOrderItemMapping {
  // prettier-ignore
  static readonly QUERY: MemoryQuery<PurchaseOrderItem, ChildRow> = new MemoryQueryBuilder<PurchaseOrderItem, ChildRow>()
    .setBeanFactory(() => new PurchaseOrderItem())
    .setTable((ctx) => ctx.ambient.db.child('purchase_order_items'))
    .setOrdering(() => PurchaseOrderItemMapping.orderingOf())
    .addI32('position', (r) => r['pos'] as number)
    .addI32('quantity', (r) => r['quantity'] as number)
    .addI32('cost',     (r) => r['cost'] as number)
    .lazy((qb) => qb
      .addBeanField('order',   PurchaseOrderRepositoryImpl.QUERY, { parent: (r) => r['orderId'], child: (r) => r.id },   PurchaseOrderRepositoryImpl.QUERY.applyConditions, (k) => k.addI64('id', (r) => r['orderId'] as number))
      .addBeanField('product', ProductRepositoryImpl.QUERY,       { parent: (r) => r['productId'], child: (r) => r.id }, ProductRepositoryImpl.QUERY.applyConditions,       (k) => k.addI64('id', (r) => r['productId'] as number)))
    .build();

  /** The list order. */
  static orderingOf(): SortKey<ChildRow>[] {
    return [MemoryOrder.asc((r) => r['pos'])];
  }
}
