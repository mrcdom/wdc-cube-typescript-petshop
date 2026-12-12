/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The supplier's derived counts in memory (the projected `productCount` and `openOrderCount`), the same as SQL's
 * expressions: over indexes of the query's tables by supplier.
 */
import type { MemoryQueryContext } from 'wdc-persistence-memory';
import { tableIndex } from '../base/table_index';
import type { StoredRow } from '../tables';

const supplierOfProduct = (r: StoredRow<'products'>) => r.supplierId;
const supplierOfOrder = (r: StoredRow<'purchase_orders'>) => r.supplierId;

/** How many products the supplier supplies. */
export function productCountOf(row: StoredRow<'suppliers'>, ctx: MemoryQueryContext): number {
  return tableIndex(ctx.ambient.db.tables.products, supplierOfProduct).get(row.id).length;
}

/** How many purchase orders of the supplier are not received yet. */
export function openOrderCountOf(row: StoredRow<'suppliers'>, ctx: MemoryQueryContext): number {
  let count = 0;
  for (const order of tableIndex(ctx.ambient.db.tables.purchase_orders, supplierOfOrder).get(row.id)) if (order.status !== 'received') count++;
  return count;
}
