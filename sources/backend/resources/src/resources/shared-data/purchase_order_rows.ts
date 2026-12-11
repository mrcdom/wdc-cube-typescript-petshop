/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The purchase order as the API sees it: the projections the resources fetch with, and the bean → DTO conversion (the
 * record, `PurchaseOrder`, and the list row, `OrderRow`). The row comes from a single query: the items with their
 * product's name and SKU (`PurchaseOrderItem.product`), not a read per item.
 */
import type { OrderRow, PurchaseOrder as PurchaseOrderDto } from 'petshop-shared-api';
import { PurchaseOrder, type PurchaseOrderItem } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-framework-domain';

const PV = ProjectionValues.INSTANCE;

/** The record's fields (with the items): what the API's `PurchaseOrder` has. */
export function purchaseOrderRecordProjection(): PurchaseOrder {
  return {
    id: PV.i64,
    supplier: { id: PV.i64 },
    unit: { id: PV.i64 },
    status: 'draft',
    items: PV.singletonList({ product: { id: PV.i64 }, quantity: PV.i32, cost: PV.i32 }),
    createdAt: PV.str,
  };
}

/** The list row: the record with the items' product name and SKU. */
export function purchaseOrderRowProjection(): PurchaseOrder {
  return {
    ...purchaseOrderRecordProjection(),
    items: PV.singletonList({ product: { id: PV.i64, name: PV.str, sku: PV.str }, quantity: PV.i32, cost: PV.i32 }),
  };
}

/** An item as the API stores it. */
function itemOf(item: PurchaseOrderItem): PurchaseOrderDto['items'][number] {
  return { productId: item.product?.id ?? 0, quantity: item.quantity ?? 0, cost: item.cost ?? 0 };
}

/** The API's record of a purchase order bean (fetched with `purchaseOrderRecordProjection`). */
export function purchaseOrderOf(order: PurchaseOrder): PurchaseOrderDto {
  return {
    id: order.id!,
    supplierId: order.supplier?.id ?? 0,
    unitId: order.unit?.id ?? 0,
    status: order.status ?? 'draft',
    items: (order.items ?? []).map(itemOf),
    createdAt: order.createdAt ?? '',
  };
}

/** The API's row of a purchase order bean (fetched with `purchaseOrderRowProjection`): with the total. */
export function purchaseOrderRowOf(order: PurchaseOrder): OrderRow {
  const items = (order.items ?? []).map((i) => ({ ...itemOf(i), productName: i.product?.name ?? '', sku: i.product?.sku ?? '' }));
  return { ...purchaseOrderOf(order), total: items.reduce((s, i) => s + i.cost * i.quantity, 0), items };
}

/** A purchase order bean from the API's record (for the writes). */
export function purchaseOrderBeanOf(order: Omit<PurchaseOrderDto, 'id'> & { id?: number }): PurchaseOrder {
  const bean = new PurchaseOrder();
  if (order.id !== undefined) bean.id = order.id;
  bean.supplier = { id: order.supplierId };
  bean.unit = { id: order.unitId };
  bean.status = order.status;
  bean.items = order.items.map((i) => ({ product: { id: i.productId }, quantity: i.quantity, cost: i.cost }));
  bean.createdAt = order.createdAt;
  return bean;
}
