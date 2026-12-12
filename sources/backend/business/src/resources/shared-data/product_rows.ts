/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The product as the API sees it: the projections the resources fetch with, and the bean → DTO conversion (the
 * record, `Product`, and the list row, `ProductRow`). The row comes from one query: the supplier's name and the
 * stock's sums (of the criteria's unit, or of every unit: `ProductCriteria.stockOf`) are fields of the projection
 * (`Product.supplier`, the derived `stock` and `minimum`); the category path comes from the tree
 * (`category_rows.ts`), read once.
 */
import type { Product as ProductDto, ProductRow } from 'petshop-shared-api';
import { fetchAll, Product, ProductCriteria, type PetshopRepo } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';
import { pathIn, readCategoryTree } from './category_rows';
import { stockStatus } from './stock_rows';

const PV = ProjectionValues.INSTANCE;

/** The record's fields (with the keys of the category and the supplier): what the API's `Product` has. */
// prettier-ignore
export function productRecordProjection(): Product {
  return {
    id:       PV.i64,
    sku:      PV.str,
    ean:      PV.str,
    name:     PV.str,
    line:     PV.str,
    category: { id: PV.i64 },
    tags:     [],
    price:    PV.i32,
    cost:     PV.i32,
    supplier: { id: PV.i64 },
    active:   PV.bool,
  };
};

/** The list row: the record plus the supplier's name and the stock's sums (of the criteria's unit, or of every unit). */
// prettier-ignore
export function productRowProjection(): Product {
  return {
    ...productRecordProjection(),
    supplier: { id: PV.i64, name: PV.str },
    stock:    PV.i32,
    minimum:  PV.i32,
  };
};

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

/** The API's row of a product bean (fetched with `productRowProjection`), with the category path. */
export function productRowOf(product: Product, path: string[]): ProductRow {
  const stock = { quantity: product.stock ?? 0, minimum: product.minimum ?? 0 };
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

/** A product's row (the stock of every unit), or `null` when there is none. */
export async function productRow(repo: PetshopRepo, id: number): Promise<ProductRow | null> {
  // prettier-ignore
  const product = await repo.products.fetchById(id, productRowProjection());
  return product ? productRowOf(product, pathIn(await readCategoryTree(repo), product.category?.id ?? 0)) : null;
}

/** The names of the products with these ids (one query; absent ids are left out). */
export async function productNames(repo: PetshopRepo, ids: Iterable<number>): Promise<Map<number, string>> {
  const wanted = [...new Set(ids)];
  if (wanted.length === 0) return new Map();
  // prettier-ignore
  const found = await fetchAll(repo.products, new ProductCriteria()
    .productId().in(wanted)
    .withProjection({ id: PV.i64, name: PV.str }));

  return new Map(found.map((p) => [p.id!, p.name ?? '']));
}
