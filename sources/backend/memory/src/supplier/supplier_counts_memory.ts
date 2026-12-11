/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The supplier's derived counts in memory (the projected `productCount` and `openOrderCount`), the same as SQL's
 * expressions: over indexes of the scope's tables by supplier.
 */
import { MemoryScope } from '../base/memory_scope';
import type { StoredRow } from '../tables';

const productsBySupplier = MemoryScope.source((db) => db.tables.products).index!((r) => r.supplierId);
const ordersBySupplier = MemoryScope.source((db) => db.tables.purchase_orders).index!((r) => r.supplierId);

/** How many products the supplier supplies. */
export function productCountOf(row: StoredRow<'suppliers'>): number {
  return productsBySupplier.get(row.id).length;
}

/** How many purchase orders of the supplier are not received yet. */
export function openOrderCountOf(row: StoredRow<'suppliers'>): number {
  let count = 0;
  for (const order of ordersBySupplier.get(row.id)) if (order.status !== 'received') count++;
  return count;
}
