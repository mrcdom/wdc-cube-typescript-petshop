/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Common reads and mappings of the `catalog` subject, used by more than one implementation (and by the import): finding the
 * product (404), reading and validating the product fields (422/409 with the usual messages), adding a product with a
 * new SKU and zero stock and saving the changed fields. What belongs to a single action stays in its implementation.
 */
import { CatalogErrors, type Product } from 'petshop-shared-api';
import { CategoryCriteria, fetchAll, ProductCriteria } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';
import type { Caller } from '../../rest/params';
import { isValidEan } from 'petshop-backend-domain/util/text';
import { bool, int, str, strs } from '../../validate';
import { fail } from '../../rest/resource';
import { productBeanOf, productOf, productRecordProjection, unitsById } from '../shared-data';
import { saveStockLevel } from '../shared-data/stock_rows';

const PV = ProjectionValues.INSTANCE;

/** The saved fields of a product (without id and SKU). */
export type ProductFields = Omit<Product, 'id' | 'sku'>;

/** The product; otherwise, 404. */
export async function findProduct(caller: Pick<Caller, 'repo'>, id: number): Promise<Product> {
  // prettier-ignore
  const product = await caller.repo.products.fetchById(id, productRecordProjection());
  if (!product) throw fail(CatalogErrors.ProductNotFound, 'notFound.product');
  return productOf(product);
}

/** Reads and validates the product fields from the body; with `current`, absent ones stay as they are. */
export async function readProduct(caller: Pick<Caller, 'repo'>, body: Record<string, unknown>, current?: Product): Promise<ProductFields> {
  const { repo: data } = caller;
  const partial = current !== undefined;
  const categoryId = int(body, 'categoryId', { label: 'category', required: !partial }) ?? current!.categoryId;
  // prettier-ignore
  const category = await data.categories.fetchById(categoryId, { id: PV.i64 });
  if (!category) throw fail(CatalogErrors.CategoryMissing, 'catalog.categoryMissing');
  // prettier-ignore
  const children = await data.categories.count(new CategoryCriteria()
    .parentId().eq(categoryId));
  if (children > 0) throw fail(CatalogErrors.CategoryNotLeaf, 'catalog.categoryLeaf');
  const ean = str(body, 'ean', { label: 'ean', required: false }) ?? current?.ean ?? '';
  if (ean && !isValidEan(ean)) throw fail(CatalogErrors.EanInvalid, 'catalog.eanInvalid');
  if (ean) {
    // prettier-ignore
    const same = await fetchAll(data.products, new ProductCriteria()
      .ean().eq(ean)
      .withProjection({ id: PV.i64 }));
    if (same.some((p) => p.id !== current?.id)) throw fail(CatalogErrors.EanTaken, 'catalog.eanTaken');
  }
  const supplierId = int(body, 'supplierId', { label: 'supplier', required: !partial }) ?? current!.supplierId;
  // prettier-ignore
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

/** Adds the product with a new SKU and zero stock in every unit; its id. */
export async function insertProduct(caller: Pick<Caller, 'repo'>, fields: ProductFields): Promise<number> {
  const { repo: data } = caller;
  const bean = productBeanOf({ ...fields, sku: '' });
  await data.products.insert(bean);
  const id = bean.id!;
  // the SKU is made of the id the insert gave
  await data.products.update({ id, sku: `PC-${String(id).padStart(5, '0')}` }, { id, sku: '' }, { id: PV.i64, sku: PV.str });
  for (const unit of (await unitsById(data)).values()) {
    await saveStockLevel(data, { productId: id, unitId: unit.id, quantity: 0, minimum: 2, batch: '', expires: null }, null);
  }
  return id;
}

/** Saves the product's changed fields (`current`: the record as read, in the request's language). */
export async function updateProduct(caller: Pick<Caller, 'repo'>, current: Product, next: Product): Promise<void> {
  await caller.repo.products.update(productBeanOf(next), productBeanOf(current), productRecordProjection());
}
