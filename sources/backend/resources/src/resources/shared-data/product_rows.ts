/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The product as the API sees it: the projections the resources fetch with, and the bean → DTO conversion (the
 * record, `Product`, and the list row, `ProductRow`). The row comes from one query: the supplier's name and the stock
 * levels (of the unit, or of every unit) are fields of the projection (`Product.supplier`, `stockLevels`); the
 * category path comes from the tree (`category_rows.ts`), read once.
 */
import type { Product as ProductDto, ProductRow, StockLevel as StockLevelDto, StockStatus } from 'petshop-shared-api';
import { fetchAll, Product, ProductCriteria, StockLevelCriteria, type PetshopRepo } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-framework-domain';
import { pathIn, readCategoryTree } from './category_rows';

const PV = ProjectionValues.INSTANCE;

/** The record's fields (with the keys of the category and the supplier): what the API's `Product` has. */
export function productRecordProjection(): Product {
  return {
    id: PV.i64,
    sku: PV.str,
    ean: PV.str,
    name: PV.str,
    line: PV.str,
    category: { id: PV.i64 },
    tags: [],
    price: PV.i32,
    cost: PV.i32,
    supplier: { id: PV.i64 },
    active: PV.bool,
  };
}

/** The list row: the record plus the supplier's name and the stock levels (of the unit, or of every unit). */
export function productRowProjection(unitId?: number): Product {
  const levels = unitId === undefined ? null : new StockLevelCriteria().unitId().eq(unitId);
  return {
    ...productRecordProjection(),
    supplier: { id: PV.i64, name: PV.str },
    stockLevels: PV.singletonList({ quantity: PV.i32, minimum: PV.i32 }, levels),
  };
}

/** The API's record of a product bean (fetched with `productRecordProjection`). */
export function productOf(product: Product): ProductDto {
  return {
    id: product.id!,
    sku: product.sku ?? '',
    ean: product.ean ?? '',
    name: product.name ?? '',
    ...(product.line != null && { line: product.line }),
    categoryId: product.category?.id ?? 0,
    tags: product.tags ?? [],
    price: product.price ?? 0,
    cost: product.cost ?? 0,
    supplierId: product.supplier?.id ?? 0,
    active: product.active ?? false,
  };
}

/** A product bean from the API's record (for the writes). */
export function productBeanOf(product: Omit<ProductDto, 'id'> & { id?: number }): Product {
  const bean = new Product();
  if (product.id !== undefined) bean.id = product.id;
  bean.sku = product.sku;
  bean.ean = product.ean;
  bean.name = product.name;
  if (product.line !== undefined) bean.line = product.line;
  bean.category = { id: product.categoryId };
  bean.tags = product.tags;
  bean.price = product.price;
  bean.cost = product.cost;
  bean.supplier = { id: product.supplierId };
  bean.active = product.active;
  return bean;
}

/** Status of a stock level (pure; the same as in `shared.ts`). */
export function stockStatus(level: Pick<StockLevelDto, 'quantity' | 'minimum'>): StockStatus {
  return level.quantity <= 0 ? 'out_of_stock' : level.quantity < level.minimum ? 'low' : 'ok';
}

/** The API's row of a product bean (fetched with `productRowProjection`), with the category path. */
export function productRowOf(product: Product, path: string[]): ProductRow {
  const levels = product.stockLevels ?? [];
  const stock = { quantity: levels.reduce((s, l) => s + (l.quantity ?? 0), 0), minimum: levels.reduce((s, l) => s + (l.minimum ?? 0), 0) };
  return {
    ...productOf(product),
    categoryName: path.at(-1) ?? '',
    categoryPath: path,
    supplierName: product.supplier?.name ?? '',
    stock: stock.quantity,
    minimum: stock.minimum,
    stockStatus: stockStatus(stock),
    imageUrl: `img/product/${product.id}.svg`,
  };
}

/** The rows of the products that match (stock of the unit, or of all units): one query, plus the category tree. */
export async function productRows(repo: PetshopRepo, criteria: ProductCriteria, unitId?: number): Promise<ProductRow[]> {
  const tree = await readCategoryTree(repo);
  const products = await fetchAll(repo.products, criteria.withProjection(productRowProjection(unitId)));
  return products.map((product) => productRowOf(product, pathIn(tree, product.category?.id ?? 0)));
}

/** A product's row (stock of the unit, or of all units), or `null` when there is none. */
export async function productRow(repo: PetshopRepo, id: number, unitId?: number): Promise<ProductRow | null> {
  const [row] = await productRows(repo, new ProductCriteria().productId().eq(id), unitId);
  return row ?? null;
}

/** The names of the products with these ids (one query; absent ids are left out). */
export async function productNames(repo: PetshopRepo, ids: Iterable<number>): Promise<Map<number, string>> {
  const wanted = [...new Set(ids)];
  if (wanted.length === 0) return new Map();
  const found = await fetchAll(repo.products, new ProductCriteria().productId().in(wanted).withProjection({ id: PV.i64, name: PV.str }));
  return new Map(found.map((p) => [p.id!, p.name ?? '']));
}
