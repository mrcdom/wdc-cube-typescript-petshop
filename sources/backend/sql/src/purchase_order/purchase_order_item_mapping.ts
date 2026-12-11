/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a purchase order's items (child table `purchase_order_items`, owned by the order: no repository of
 * its own; read through the order's projection, written by `PurchaseOrderRepositoryImpl` in cascade).
 */
import { PurchaseOrderItem } from 'petshop-backend-domain';
import { JsonQueryBuilder, type JsonQuery, type SortField } from 'wdc-framework-sql';
import { ProductRepositoryImpl } from '../product/product_repository_impl';
import { EN_PURCHASE_ORDER_ITEM, type EnPurchaseOrderItem } from './en_purchase_order_item';
import { PurchaseOrderRepositoryImpl } from './purchase_order_repository_impl';

export class PurchaseOrderItemMapping {
  static readonly QUERY: JsonQuery<PurchaseOrderItem, EnPurchaseOrderItem> = new JsonQueryBuilder<PurchaseOrderItem, EnPurchaseOrderItem>()
    .setAlias('poi')
    .setBeanFactory(() => new PurchaseOrderItem())
    .setTableFactory((alias) => EN_PURCHASE_ORDER_ITEM.as(alias))
    .setOrdering((t) => PurchaseOrderItemMapping.orderingOf(t))
    .addI32(
      'position',
      (b) => b.position,
      (b, v) => (b.position = v),
      (t) => t.POS,
    )
    .addI32(
      'quantity',
      (b) => b.quantity,
      (b, v) => (b.quantity = v),
      (t) => t.QUANTITY,
    )
    .addI32(
      'cost',
      (b) => b.cost,
      (b, v) => (b.cost = v),
      (t) => t.COST,
    )
    .lazy((qb) => {
      qb.addBeanField(
        'order',
        (b) => b.order,
        (b, v) => (b.order = v),
        PurchaseOrderRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().ORDER_ID)),
        (key) => key.addI64('id', (t) => t.ORDER_ID),
      );
      qb.addBeanField(
        'product',
        (b) => b.product,
        (b, v) => (b.product = v),
        ProductRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().PRODUCT_ID), ProductRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.PRODUCT_ID),
      );
    })
    .build();

  /** The list order. */
  static orderingOf(t: EnPurchaseOrderItem): SortField[] {
    return [t.POS.asc()];
  }
}
