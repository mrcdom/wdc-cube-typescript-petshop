/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The stock as the API sees it: the projections the resources fetch with, the bean → DTO conversion (the level,
 * `StockLevel`; the unit's row, `StockRow`; the movement, `StockMovement`) and the reads and writes the other subjects
 * share (a level by key, the levels of a product or a unit, the quantity of a level). The row comes from a single
 * query of the levels: the product's data and the keys of its category and supplier are fields of the projection
 * (`StockLevel.product.category.id`...); the category's and the supplier's names come from those short lists, read
 * once (their names in the projection cost a subselect per row: twice the query's time on PGlite).
 */
import type { StockLevel as StockLevelDto, StockMovement as StockMovementDto, StockRow, StockStatus } from 'petshop-shared-api';
import { fetchAll, StockLevel, StockLevelCriteria, StockMovement, type PetshopRepo } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-framework-domain';

const PV = ProjectionValues.INSTANCE;

/** Status of a stock level (pure; the same as in `shared.ts`). */
export function stockStatus(level: Pick<StockLevelDto, 'quantity' | 'minimum'>): StockStatus {
  return level.quantity <= 0 ? 'out_of_stock' : level.quantity < level.minimum ? 'low' : 'ok';
}

/** The level's fields (with the keys of the product and the unit): what the API's `StockLevel` has. */
export function stockLevelProjection(): StockLevel {
  return { product: { id: PV.i64 }, unit: { id: PV.i64 }, quantity: PV.i32, minimum: PV.i32, batch: PV.str, expires: PV.str };
}

/** The unit's stock row: the level plus the product's data and the keys of its category and supplier. */
export function stockRowProjection(): StockLevel {
  return {
    ...stockLevelProjection(),
    product: { id: PV.i64, sku: PV.str, name: PV.str, cost: PV.i32, price: PV.i32, category: { id: PV.i64 }, supplier: { id: PV.i64 } },
  };
}

/** The API's level of a bean (fetched with `stockLevelProjection`). */
export function stockLevelOf(level: StockLevel): StockLevelDto {
  return {
    productId: level.product?.id ?? 0,
    unitId: level.unit?.id ?? 0,
    quantity: level.quantity ?? 0,
    minimum: level.minimum ?? 0,
    batch: level.batch ?? '',
    expires: level.expires ?? null,
  };
}

/** The API's stock row of a bean (fetched with `stockRowProjection`), with the names of the categories and suppliers. */
export function stockRowOf(level: StockLevel, categoryName: ReadonlyMap<number, string>, supplierName: ReadonlyMap<number, string>): StockRow {
  const record = stockLevelOf(level);
  const product = level.product ?? {};
  const cost = product.cost ?? 0;
  const categoryId = product.category?.id ?? 0;
  const supplierId = product.supplier?.id ?? 0;
  return {
    ...record,
    sku: product.sku ?? '',
    productName: product.name ?? '',
    categoryId,
    categoryName: categoryName.get(categoryId) ?? '',
    supplierId,
    supplierName: supplierName.get(supplierId) ?? '',
    cost,
    price: product.price ?? 0,
    value: Math.max(0, record.quantity) * cost,
    status: stockStatus(record),
  };
}

/** A level bean from the API's level (for the writes). */
export function stockLevelBeanOf(level: StockLevelDto): StockLevel {
  const bean = new StockLevel();
  bean.product = { id: level.productId };
  bean.unit = { id: level.unitId };
  bean.quantity = level.quantity;
  bean.minimum = level.minimum;
  bean.batch = level.batch;
  if (level.expires != null) bean.expires = level.expires;
  return bean;
}

/** The API's movement of a bean (fetched with the default projection). */
export function stockMovementOf(movement: StockMovement): StockMovementDto {
  return {
    id: movement.id!,
    productId: movement.product?.id ?? 0,
    unitId: movement.unit?.id ?? 0,
    kind: movement.kind ?? 'in',
    quantity: movement.quantity ?? 0,
    at: movement.at ?? '',
    userId: movement.user?.id ?? 0,
  };
}

/** A movement bean from the API's movement, without the id (the insert gives it). */
export function stockMovementBeanOf(movement: Omit<StockMovementDto, 'id'>): StockMovement {
  const bean = new StockMovement();
  bean.product = { id: movement.productId };
  bean.unit = { id: movement.unitId };
  bean.kind = movement.kind;
  bean.quantity = movement.quantity;
  bean.at = movement.at;
  bean.user = { id: movement.userId };
  return bean;
}

// :: Reads and writes shared by the subjects (stock, catalog, sales, purchase orders, reports)

/** The API's level of a product in a unit, or `null` when there is none. */
export async function stockLevelAt(repo: PetshopRepo, productId: number, unitId: number): Promise<StockLevelDto | null> {
  const level = await repo.stock.fetchById({ productId, unitId }, stockLevelProjection());
  return level ? stockLevelOf(level) : null;
}

/** The product, quantity and minimum of the levels that match (a product's, a unit's), by product and unit. */
export async function stockQuantities(repo: PetshopRepo, criteria: StockLevelCriteria): Promise<{ productId: number; quantity: number; minimum: number }[]> {
  const levels = await fetchAll(repo.stock, criteria.withProjection({ product: { id: PV.i64 }, quantity: PV.i32, minimum: PV.i32 }));
  return levels.map((l) => ({ productId: l.product?.id ?? 0, quantity: l.quantity ?? 0, minimum: l.minimum ?? 0 }));
}

/** Writes a level's new quantity (only that column); returns the level with it. */
export async function setStockQuantity(repo: PetshopRepo, level: StockLevelDto, quantity: number): Promise<StockLevelDto> {
  const key = { product: { id: level.productId }, unit: { id: level.unitId } };
  await repo.stock.update({ ...key, quantity }, { ...key, quantity: level.quantity }, { quantity: PV.i32 });
  return { ...level, quantity };
}

/** Writes a level: its fields that differ from `previous` (the level as read), or a new one when there is none. */
export async function saveStockLevel(repo: PetshopRepo, level: StockLevelDto, previous: StockLevelDto | null): Promise<StockLevelDto> {
  if (previous) await repo.stock.update(stockLevelBeanOf(level), stockLevelBeanOf(previous), stockLevelProjection());
  else await repo.stock.insert(stockLevelBeanOf(level));
  return level;
}
