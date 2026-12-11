/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Product rows: category path, stock and stock status.
 */
import type { Product, ProductRow, StockLevel, StockStatus } from 'petshop-shared-api';
import { CategoryCriteria, StockLevelCriteria, SupplierCriteria } from 'petshop-backend-domain';
import type { PetshopRepo } from 'petshop-backend-domain';

/** Category path up to the root ("Alimentação › Ração para cães › ..."). */
export async function categoryPath(repo: PetshopRepo, categoryId: number): Promise<string[]> {
  const names: string[] = [];
  let current = await repo.categories.fetchById(categoryId);
  for (let guard = 0; current && guard < 10; guard++) {
    names.unshift(current.name);
    current = current.parentId === null ? null : await repo.categories.fetchById(current.parentId);
  }
  return names;
}

/** Ids of the category and all its descendants. */
export async function categoryAndDescendants(repo: PetshopRepo, categoryId: number): Promise<Set<number>> {
  const ids = new Set([categoryId]);
  const all = await repo.categories.list(new CategoryCriteria());
  for (let grew = true; grew;) {
    grew = false;
    for (const c of all) if (c.parentId !== null && ids.has(c.parentId) && !ids.has(c.id)) (ids.add(c.id), (grew = true));
  }
  return ids;
}

/** Status of a stock level (pure; the same as in `shared.ts`). */
export function stockStatus(level: Pick<StockLevel, 'quantity' | 'minimum'>): StockStatus {
  return level.quantity <= 0 ? 'out_of_stock' : level.quantity < level.minimum ? 'low' : 'ok';
}

/** A product's stock in one unit, or summed over the units. */
export async function stockOf(repo: PetshopRepo, product: Product, unitId?: number): Promise<{ quantity: number; minimum: number }> {
  const criteria = new StockLevelCriteria().productId().eq(product.id);
  if (unitId !== undefined) criteria.unitId().eq(unitId);
  const levels = await repo.stock.list(criteria);
  return { quantity: levels.reduce((s, l) => s + l.quantity, 0), minimum: levels.reduce((s, l) => s + l.minimum, 0) };
}

/** Product row (stock of the unit, or of all units). */
export async function productRow(repo: PetshopRepo, product: Product, unitId?: number): Promise<ProductRow> {
  const path = await categoryPath(repo, product.categoryId);
  const stock = await stockOf(repo, product, unitId);
  return {
    ...product,
    categoryName: path.at(-1) ?? '',
    categoryPath: path,
    supplierName: (await repo.suppliers.fetchById(product.supplierId))?.name ?? '',
    stock: stock.quantity,
    minimum: stock.minimum,
    stockStatus: stockStatus(stock),
    imageUrl: `img/product/${product.id}.svg`,
  };
}

/**
 * Rows for several products (stock of the unit, or of all units): the same as `productRow`, reading categories,
 * suppliers and stock just once (instead of a few reads per product).
 */
export async function productRowsOf(repo: PetshopRepo, products: readonly Product[], unitId?: number): Promise<ProductRow[]> {
  const categories = new Map((await repo.categories.list(new CategoryCriteria())).map((c) => [c.id, c]));
  const suppliers = new Map((await repo.suppliers.list(new SupplierCriteria())).map((s) => [s.id, s.name]));
  const levels = await repo.stock.list(unitId === undefined ? new StockLevelCriteria() : new StockLevelCriteria().unitId().eq(unitId));
  const stock = new Map<number, { quantity: number; minimum: number }>();
  for (const level of levels) {
    const sum = stock.get(level.productId) ?? { quantity: 0, minimum: 0 };
    sum.quantity += level.quantity;
    sum.minimum += level.minimum;
    stock.set(level.productId, sum);
  }
  const pathOf = (categoryId: number): string[] => {
    const names: string[] = [];
    let current = categories.get(categoryId);
    for (let guard = 0; current && guard < 10; guard++) {
      names.unshift(current.name);
      current = current.parentId === null ? undefined : categories.get(current.parentId);
    }
    return names;
  };
  return products.map((product) => {
    const path = pathOf(product.categoryId);
    const level = stock.get(product.id) ?? { quantity: 0, minimum: 0 };
    return {
      ...product,
      categoryName: path.at(-1) ?? '',
      categoryPath: path,
      supplierName: suppliers.get(product.supplierId) ?? '',
      stock: level.quantity,
      minimum: level.minimum,
      stockStatus: stockStatus(level),
      imageUrl: `img/product/${product.id}.svg`,
    };
  });
}
