/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Common reads and mappings of the `catalog` subject, used by more than one Resource (and by the import): finding the
 * product (404), reading and validating the product fields (422/409 with the usual messages) and adding a product
 * with a new SKU and zero stock. What belongs to a single action stays in its Resource.
 */
import { CatalogErrors, type Product } from 'petshop-shared-api';
import { CategoryCriteria, ProductCriteria } from 'petshop-backend-domain';
import type { Caller } from '../../rest/params';
import { isValidEan } from 'petshop-backend-domain/util/text';
import { bool, int, str, strs } from '../../validate';
import { fail } from '../../rest/resource';
import { unitsById } from '../shared-data';
import { saveStockLevel } from '../shared-data/stock_rows';

/** The saved fields of a product (without id and SKU). */
export type ProductFields = Omit<Product, 'id' | 'sku'>;

/** The product; otherwise, 404. */
export async function findProduct(caller: Pick<Caller, 'repo'>, id: number): Promise<Product> {
  const product = await caller.repo.products.fetchById(id);
  if (!product) throw fail(CatalogErrors.ProductNotFound, 'notFound.product');
  return product;
}

/** Reads and validates the product fields from the body; with `current`, absent ones stay as they are. */
export async function readProduct(caller: Pick<Caller, 'repo'>, body: Record<string, unknown>, current?: Product): Promise<ProductFields> {
  const { repo: data } = caller;
  const partial = current !== undefined;
  const categoryId = int(body, 'categoryId', { label: 'category', required: !partial }) ?? current!.categoryId;
  const category = await data.categories.fetchById(categoryId);
  if (!category) throw fail(CatalogErrors.CategoryMissing, 'catalog.categoryMissing');
  if ((await data.categories.count(new CategoryCriteria().parentId().eq(categoryId))) > 0) throw fail(CatalogErrors.CategoryNotLeaf, 'catalog.categoryLeaf');
  const ean = str(body, 'ean', { label: 'ean', required: false }) ?? current?.ean ?? '';
  if (ean && !isValidEan(ean)) throw fail(CatalogErrors.EanInvalid, 'catalog.eanInvalid');
  if (ean && (await data.products.list(new ProductCriteria().ean().eq(ean))).some((p) => p.id !== current?.id))
    throw fail(CatalogErrors.EanTaken, 'catalog.eanTaken');
  const supplierId = int(body, 'supplierId', { label: 'supplier', required: !partial }) ?? current!.supplierId;
  if (!(await data.suppliers.fetchById(supplierId))) throw fail(CatalogErrors.SupplierMissing, 'catalog.supplierMissing');
  const tags = strs(body, 'tags', { label: 'tags', required: false }) ?? current?.tags ?? [];
  for (const tag of tags) if (!/^[a-z0-9][a-z0-9_-]{0,31}$/.test(tag)) throw fail(CatalogErrors.TagInvalid, 'catalog.tagInvalid', { tag });
  const price = int(body, 'price', { label: 'price', min: 0, required: !partial }) ?? current!.price;
  const cost = int(body, 'cost', { label: 'cost', min: 0, required: !partial }) ?? current!.cost;
  return {
    ean,
    name: str(body, 'name', { label: 'name', max: 120, required: !partial }) ?? current!.name,
    categoryId,
    tags: [...new Set(tags)],
    price,
    cost,
    supplierId,
    active: bool(body, 'active', { label: 'active', required: false }) ?? current?.active ?? true,
  };
}

/** Adds the product with a new SKU and zero stock in every unit. */
export async function insertProduct(caller: Pick<Caller, 'repo'>, fields: ProductFields): Promise<Product> {
  const { repo: data } = caller;
  const draft = await data.products.create({ ...fields, sku: '' });
  const product = await data.products.save({ ...draft, sku: `PC-${String(draft.id).padStart(5, '0')}` });
  for (const unit of (await unitsById(data)).values()) {
    await saveStockLevel(data, { productId: product.id, unitId: unit.id, quantity: 0, minimum: 2, batch: '', expires: null }, null);
  }
  return product;
}
