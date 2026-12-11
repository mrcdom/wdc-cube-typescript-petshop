/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Product, PurchaseOrder, StockMovement, Supplier, Unit, User } from 'petshop-shared-api';
import { addDays, at, dayNumber } from 'petshop-backend-domain/util/dates';
import type { SeedContext } from '../context';

/** Generates the purchase orders and the stock movements (receipts from received orders and adjustments). */
export function generateOrders(
  ctx: SeedContext,
  units: readonly Unit[],
  users: readonly User[],
  suppliers: readonly Supplier[],
  products: readonly Product[],
): { orders: PurchaseOrder[]; movements: StockMovement[] } {
  const rng = ctx.rng('pedidos');
  const bySupplier = new Map<number, Product[]>();
  for (const p of products) if (p.active) bySupplier.set(p.supplierId, [...(bySupplier.get(p.supplierId) ?? []), p]);
  const managers = (unitId: number) => users.filter((u) => u.profile === 'manager' && u.unitIds.includes(unitId));
  const anchorDay = dayNumber(ctx.anchor);
  const orders: PurchaseOrder[] = [];
  const movements: StockMovement[] = [];
  const drafts: Omit<PurchaseOrder, 'id'>[] = [];
  for (const supplier of suppliers) {
    const catalog = bySupplier.get(supplier.id) ?? [];
    if (!catalog.length) continue;
    const count = rng.int(2, 5);
    for (let i = 0; i < count; i++) {
      const back = rng.int(0, 180);
      const status: PurchaseOrder['status'] = back <= 1 && rng.chance(0.5) ? 'draft' : back < supplier.leadDays ? 'sent' : 'received';
      drafts.push({
        supplierId: supplier.id,
        unitId: rng.pick(units).id,
        status,
        items: rng.sample(catalog, rng.int(3, 10)).map((p) => ({ productId: p.id, quantity: rng.pick([6, 12, 12, 24, 24, 36, 48]), cost: p.cost })),
        createdAt: at(addDays(ctx.anchor, -back), rng.int(8 * 60, 17 * 60)),
      });
    }
  }
  drafts.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const draft of drafts) {
    const order: PurchaseOrder = { id: orders.length + 1, ...draft };
    orders.push(order);
    if (order.status !== 'received') continue;
    const supplier = suppliers[order.supplierId - 1]!;
    const received = addDays(order.createdAt.slice(0, 10), supplier.leadDays);
    if (dayNumber(received) > anchorDay) continue;
    const who = managers(order.unitId)[0] ?? users[0]!;
    for (const item of order.items) {
      movements.push({
        id: movements.length + 1,
        productId: item.productId,
        unitId: order.unitId,
        kind: 'in',
        quantity: item.quantity,
        at: at(received, rng.int(9 * 60, 16 * 60)),
        userId: who.id,
      });
    }
  }
  // sparse inventory adjustments
  for (let i = 0; i < 300; i++) {
    const product = rng.pick(products);
    const unit = rng.pick(units);
    movements.push({
      id: 0,
      productId: product.id,
      unitId: unit.id,
      kind: 'adjustment',
      quantity: rng.pick([-3, -2, -1, -1, 1, 2]),
      at: at(addDays(ctx.anchor, -rng.int(0, 180)), rng.int(8 * 60, 18 * 60)),
      userId: (managers(unit.id)[0] ?? users[0]!).id,
    });
  }
  movements.sort((a, b) => a.at.localeCompare(b.at));
  movements.forEach((m, i) => (m.id = i + 1));
  return { orders, movements };
}
