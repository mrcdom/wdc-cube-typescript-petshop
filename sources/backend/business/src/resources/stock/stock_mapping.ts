/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * What is common to the `stock` subject (and to receiving a purchase order): the stock movement of a product in a
 * unit, with the movement record.
 */
import { StockErrors, type MovementKind, type StockLevel } from 'petshop-shared-api';
import type { Caller } from '../../rest/params';
import { fail } from '../../rest/resource';
import { setStockQuantity, stockLevelAt, stockMovementBeanOf } from '../shared-data';

/** Posts the movement (in, out or adjustment) and returns the resulting stock; no stock, 404; negative, 409. */
export async function moveStock(caller: Caller, productId: number, unitId: number, kind: MovementKind, quantity: number): Promise<StockLevel> {
  const { repo } = caller;
  const level = await stockLevelAt(repo, productId, unitId);
  if (!level) throw fail(StockErrors.NotFound, 'notFound.stock');
  const delta = kind === 'out' ? -quantity : quantity;
  if (level.quantity + delta < 0) throw fail(StockErrors.Short, 'catalog.stockShort', { quantity: level.quantity });
  await repo.stockMovements.insert(stockMovementBeanOf({ productId, unitId, kind, quantity: delta, at: repo.context.now(), userId: caller.user.id }));
  return setStockQuantity(repo, level, level.quantity + delta);
}
