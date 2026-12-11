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
import { MemoryScope } from '../base/memory_scope';
import { CategoryRepositoryImpl } from '../category/category_repository_impl';
import { StockLevelRepositoryImpl } from '../stock_level/stock_level_repository_impl';
import { SupplierRepositoryImpl } from '../supplier/supplier_repository_impl';
import type { StoredRow } from '../tables';

type ProductRow = StoredRow<'products'>;
const changed = Repository.changed;
const { translated } = MemoryRepositoryBase;

/** The stock levels of a product (an index of the scope's stock table). */
const levelsOf = MemoryScope.source((db) => db.tables.stock_levels).index!((r) => r.productId);

export class ProductRepositoryImpl extends MemoryRepositoryBase<Product, ProductCriteria, number> implements ProductRepository {
  static readonly QUERY: MemoryQuery<Product, ProductRow> = new MemoryQueryBuilder<Product, ProductRow>()
    .setBeanFactory(() => new Product())
    .setTable(MemoryScope.source((db) => db.tables.products))
    .setOrdering((criteria) => ProductRepositoryImpl.orderingOf(criteria))
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (r) => r.id,
    )
    .addStr(
      'sku',
      (b) => b.sku,
      (b, v) => (b.sku = v),
      (r) => r.sku,
    )
    .addStr(
      'ean',
      (b) => b.ean,
      (b, v) => (b.ean = v),
      (r) => r.ean,
    )
    .addStr(
      'name',
      (b) => b.name,
      (b, v) => (b.name = v),
      (r) => translated(r, 'name'),
    )
    .addStr(
      'line',
      (b) => b.line,
      (b, v) => (b.line = v),
      (r) => translated(r, 'line'),
    )
    .addField(
      'tags',
      (b) => b.tags,
      (b, v) => (b.tags = v),
      (r) => r.tags,
      [],
    )
    .addI32(
      'price',
      (b) => b.price,
      (b, v) => (b.price = v),
      (r) => r.price,
    )
    .addI32(
      'cost',
      (b) => b.cost,
      (b, v) => (b.cost = v),
      (r) => r.cost,
    )
    .addBit(
      'active',
      (b) => b.active,
      (b, v) => (b.active = v),
      (r) => r.active,
    )
    .lazy((qb) => {
      qb.addBeanField(
        'category',
        (b) => b.category,
        (b, v) => (b.category = v),
        CategoryRepositoryImpl.QUERY,
        { parent: (r) => r.categoryId, child: (r) => r.id },
        (key) => key.addI64('id', (r) => r.categoryId),
      );
      qb.addBeanField(
        'supplier',
        (b) => b.supplier,
        (b, v) => (b.supplier = v),
        SupplierRepositoryImpl.QUERY,
        { parent: (r) => r.supplierId, child: (r) => r.id },
        (key) => key.addI64('id', (r) => r.supplierId),
      );
      qb.addBeanListField(
        'stockLevels',
        (b) => b.stockLevels,
        (b, v) => (b.stockLevels = v),
        StockLevelRepositoryImpl.QUERY,
        { parent: (r) => r.id, child: (r) => r.productId },
      );
    })
    .lazy((qb) => ProductRepositoryImpl.applyConditions(qb))
    .build();

  /** No ordering provisioned: by key. */
  static orderingOf(criteria: unknown): SortKey<ProductRow>[] {
    if (criteria instanceof ProductCriteria && criteria.orderBy) throw new InvalidRequestException(`products: unknown order: ${criteria.orderBy}`);
    return [MemoryOrder.asc((r) => r.id)];
  }

  // :: Conditions (the criteria's fields over the row; a collection of products filters with these too)

  static applyConditions(qb: MemoryQueryBuilder<Product, ProductRow>): void {
    qb.addCriterion('productId', (r) => r.id)
      .addCriterion('categoryId', (r) => r.categoryId)
      .addCriterion('supplierId', (r) => r.supplierId)
      .addCriterion('sku', (r) => r.sku)
      .addCriterion('ean', (r) => r.ean)
      // the name in the request's language (as it reads)
      .addCriterion('name', (r) => translated(r, 'name'))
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
    return this.inScope(() => ProductRepositoryImpl.QUERY.count(criteria));
  }

  async fetch(criteria: ProductCriteria, offset = 0, limit = 0): Promise<Product[]> {
    const projection = MemoryRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return this.inScope(() => ProductRepositoryImpl.QUERY.fetch(criteria, projection, offset, limit));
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
    const ids = this.inScope(() => ProductRepositoryImpl.QUERY.rows(criteria).map((r) => r.id));
    // a product with stock levels stays (the stock is deleted first, by the stock subject)
    if (this.inScope(() => ids.some((id) => levelsOf.get(id).length > 0))) throw new InvalidRequestException('delete of a Product with stock levels');
    for (const id of ids) this.db.tables.products.delete(id);
    return ids.length;
  }
}
