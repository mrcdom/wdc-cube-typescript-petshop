/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The products in memory: translatable name and line, the tags as a JSON value; their category, supplier and stock
 * levels as relations.
 */
import { Product, ProductCriteria, ProductRepository, type VersionStamp } from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-framework-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { tableIndex } from '../base/table_index';
import { CategoryRepositoryImpl } from '../category/category_repository_impl';
import { StockLevelRepositoryImpl } from '../stock_level/stock_level_repository_impl';
import { SupplierRepositoryImpl } from '../supplier/supplier_repository_impl';
import type { StoredRow } from '../tables';

type ProductRow = StoredRow<'products'>;
const changed = Repository.changed;
const { translated } = MemoryRepositoryBase;

/** The stock levels' product (the index of the delete guard). */
const productOfLevel = (r: StoredRow<'stock_levels'>) => r.productId;

export class ProductRepositoryImpl extends MemoryRepositoryBase<Product, ProductCriteria, number> implements ProductRepository {
  // prettier-ignore
  static readonly QUERY: MemoryQuery<Product, ProductRow> = new MemoryQueryBuilder<Product, ProductRow>()
    .setBeanFactory(() => new Product())
    .setTable((ctx) => ctx.ambient.db.tables.products)
    .setOrdering((criteria) => ProductRepositoryImpl.orderingOf(criteria))
    .addI64('id',     (r) => r.id)
    .addStr('sku',    (r) => r.sku)
    .addStr('ean',    (r) => r.ean)
    .addStr('name',   (r, ctx) => translated(r, 'name', ctx))
    .addStr('line',   (r, ctx) => translated(r, 'line', ctx))
    .addJson('tags',  (r) => r.tags, [])
    .addI32('price',  (r) => r.price)
    .addI32('cost',   (r) => r.cost)
    .addBit('active', (r) => r.active)
    .lazy((qb) => qb
      .addBeanField    ('category',    CategoryRepositoryImpl.QUERY,   { parent: (r) => r.categoryId, child: (r) => r.id }, CategoryRepositoryImpl.QUERY.applyConditions, (k) => k.addI64('id', (r) => r.categoryId))
      .addBeanField    ('supplier',    SupplierRepositoryImpl.QUERY,   { parent: (r) => r.supplierId, child: (r) => r.id }, SupplierRepositoryImpl.QUERY.applyConditions, (k) => k.addI64('id', (r) => r.supplierId))
      .addBeanListField('stockLevels', StockLevelRepositoryImpl.QUERY, { parent: (r) => r.id, child: (r) => r.productId },  StockLevelRepositoryImpl.QUERY.applyConditions))
    .lazy((qb) => ProductRepositoryImpl.applyConditions(qb))
    .build();

  /** No ordering provisioned: by key. */
  static orderingOf(criteria: unknown): SortKey<ProductRow>[] {
    if (criteria instanceof ProductCriteria && criteria.orderBy) throw new InvalidRequestException(`products: unknown order: ${criteria.orderBy}`);
    return [MemoryOrder.asc((r) => r.id)];
  }

  // :: Conditions (the criteria's fields over the row; a collection of products filters with these too)

  static applyConditions(qb: MemoryQueryBuilder<Product, ProductRow>): void {
    qb.addKeyCriterion('productId', (r) => r.id)
      .addCriterion('categoryId', (r) => r.categoryId)
      .addCriterion('supplierId', (r) => r.supplierId)
      .addCriterion('sku', (r) => r.sku)
      .addCriterion('ean', (r) => r.ean)
      // the name in the request's language (as it reads)
      .addCriterion('name', (r, ctx) => translated(r, 'name', ctx))
      .addCriterion('active', (r) => r.active);
  }

  // :: ProductRepository

  newProjection(): Product {
    return ProductRepository.newProjection();
  }

  fetchById(id: number, projection?: Product | null): Promise<Product | null> {
    return ProductRepository.fetchById(this, id, projection);
  }

  async count(criteria: ProductCriteria): Promise<number> {
    return ProductRepositoryImpl.QUERY.count(criteria, { projection: criteria?.projection, ...this.options() });
  }

  async fetch(criteria: ProductCriteria, offset = 0, limit = 0): Promise<Product[]> {
    const projection = MemoryRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return ProductRepositoryImpl.QUERY.fetch(criteria, projection, { offset, limit, ...this.options() });
  }

  /** The version stamp of the products (the caches of the resources, `memo`). */
  version(): VersionStamp {
    const table = this.db.tables.products;
    return { owner: table, version: table.version };
  }

  async insert(product: Product): Promise<boolean> {
    const table = this.db.tables.products;
    product.id ??= table.nextId();
    const row: Record<string, unknown> = {
      id: product.id,
      sku: product.sku ?? '',
      ean: product.ean ?? '',
      categoryId: product.category?.id ?? null,
      tags: [...(product.tags ?? [])],
      price: product.price ?? 0,
      cost: product.cost ?? 0,
      supplierId: product.supplier?.id ?? null,
      active: product.active ?? true,
    };
    this.setTranslated(row, 'name', product.name ?? '', true);
    if (product.line != null) this.setTranslated(row, 'line', product.line, true);
    table.insert(row as unknown as ProductRow);
    return true;
  }

  async update(newBean: Product, oldBean?: Product | null, projection?: Product | null): Promise<boolean> {
    const id = MemoryRepositoryBase.requireKey(newBean?.id, 'update of Product');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    if (!this.db.tables.products.has(id)) return false;
    const changes: Record<string, unknown> = {};
    if (changed(newBean, oldBean, projection, (p) => p.sku)) changes['sku'] = newBean.sku ?? '';
    if (changed(newBean, oldBean, projection, (p) => p.ean)) changes['ean'] = newBean.ean ?? '';
    if (changed(newBean, oldBean, projection, (p) => p.name)) this.setTranslated(changes, 'name', newBean.name ?? '', false);
    if (changed(newBean, oldBean, projection, (p) => p.line)) this.setTranslated(changes, 'line', newBean.line ?? null, false);
    if (changed(newBean, oldBean, projection, (p) => p.category?.id)) changes['categoryId'] = newBean.category?.id ?? null;
    if (changed(newBean, oldBean, projection, (p) => p.tags)) changes['tags'] = [...(newBean.tags ?? [])];
    if (changed(newBean, oldBean, projection, (p) => p.price)) changes['price'] = newBean.price ?? 0;
    if (changed(newBean, oldBean, projection, (p) => p.cost)) changes['cost'] = newBean.cost ?? 0;
    if (changed(newBean, oldBean, projection, (p) => p.supplier?.id)) changes['supplierId'] = newBean.supplier?.id ?? null;
    if (changed(newBean, oldBean, projection, (p) => p.active)) changes['active'] = newBean.active ?? true;
    return Object.keys(changes).length > 0 && this.db.tables.products.patch(id, changes as Partial<ProductRow>);
  }

  async delete(criteria: ProductCriteria): Promise<number> {
    // products go by any of their fields, but not by none: empty criteria would delete every product
    if (!MemoryRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of Product without any criterion');
    const ids = ProductRepositoryImpl.QUERY.rows(criteria, null, this.options()).map((r) => r.id);
    // a product with stock levels stays (the stock is deleted first, by the stock subject)
    const levels = tableIndex(this.db.tables.stock_levels, productOfLevel);
    if (ids.some((id) => levels.get(id).length > 0)) throw new InvalidRequestException('delete of a Product with stock levels');
    for (const id of ids) this.db.tables.products.delete(id);
    return ids.length;
  }
}
