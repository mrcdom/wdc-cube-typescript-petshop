/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Product, StockLevel, Unit } from 'petshop-shared-api';
import { addDays } from 'petshop-backend-domain/util/dates';
import type { SeedContext } from '../context';
import type { CategorySeed } from './categories';

/** Generates the stock of each product in each unit. */
export function generateStock(
  ctx: SeedContext,
  units: readonly Unit[],
  products: readonly Product[],
  categories: readonly CategorySeed[],
  pop: Float64Array,
): StockLevel[] {
  const rng = ctx.rng('estoque');
  const levels: StockLevel[] = [];
  for (const product of products) {
    const perishable = categories[product.categoryId - 1]!.leaf?.perishable ?? false;
    for (const unit of units) {
      const minimum = Math.max(2, Math.round(3 + pop[product.id]! * 25 + rng.int(0, 4)));
      const roll = rng.next();
      const quantity = roll < 0.03 ? 0 : roll < 0.11 ? rng.int(1, minimum - 1) : Math.round(minimum * (1.1 + rng.next() * 3.5));
      levels.push({
        productId: product.id,
        unitId: unit.id,
        quantity,
        minimum,
        batch: perishable ? `${String.fromCharCode(65 + rng.int(0, 25))}${rng.digits(5)}` : '',
        expires: perishable ? addDays(ctx.anchor, rng.chance(0.04) ? rng.int(-5, 20) : rng.int(21, 540)) : null,
      });
    }
  }
  return levels;
}
