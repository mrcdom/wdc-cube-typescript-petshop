/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a purchase order's items (child table `purchase_order_items`, owned by the order: no repository of
 * its own; read through the order's projection, written by `PurchaseOrderRepositoryImpl` in cascade).
 */
import { PurchaseOrderItem, type ChildRow } from 'petshop-backend-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryScope } from '../base/memory_scope';
import { ProductRepositoryImpl } from '../product/product_repository_impl';
import { PurchaseOrderRepositoryImpl } from './purchase_order_repository_impl';

export class PurchaseOrderItemMapping {
  static readonly QUERY: MemoryQuery<PurchaseOrderItem, ChildRow> = new MemoryQueryBuilder<PurchaseOrderItem, ChildRow>()
    .setBeanFactory(() => new PurchaseOrderItem())
    .setTable(MemoryScope.source((db) => db.child('purchase_order_items')))
    .setOrdering(() => PurchaseOrderItemMapping.orderingOf())
    .addI32(
      'position',
      (b) => b.position,
      (b, v) => (b.position = v),
      (r) => r['pos'] as number,
    )
    .addI32(
      'quantity',
      (b) => b.quantity,
      (b, v) => (b.quantity = v),
      (r) => r['quantity'] as number,
    )
    .addI32(
      'cost',
      (b) => b.cost,
      (b, v) => (b.cost = v),
      (r) => r['cost'] as number,
    )
    .lazy((qb) => {
      qb.addBeanField(
        'order',
        (b) => b.order,
        (b, v) => (b.order = v),
        PurchaseOrderRepositoryImpl.QUERY,
        { parent: (r) => r['orderId'], child: (r) => r.id },
        (key) => key.addI64('id', (r) => r['orderId'] as number),
      );
      qb.addBeanField(
        'product',
        (b) => b.product,
        (b, v) => (b.product = v),
        ProductRepositoryImpl.QUERY,
        { parent: (r) => r['productId'], child: (r) => r.id },
        (key) => key.addI64('id', (r) => r['productId'] as number),
      );
    })
    .build();

  /** The list order. */
  static orderingOf(): SortKey<ChildRow>[] {
    return [MemoryOrder.asc((r) => r['pos'])];
  }
}
