/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The products in memory: translatable name and line, the tags as a JSON value; their category, supplier and stock
 * levels as relations; the derived stock (the levels' sums, of the criteria's unit or of every unit). The texts sort
 * by their sort keys and are searched normalized (`collation_cache.ts`), as SQL's stored columns.
 */
import {
  ContainsAllCriterion,
  Product,
  ProductCriteria,
  ProductRepository,
  productOrderTerms,
  WordsCriterion,
  type VersionStamp,
} from 'petshop-backend-domain';
import { InvalidRequestException, Repository, type Counted, type Criterion } from 'wdc-persistence-domain';
import { MemoryCriterionTranslator, MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type MemoryQueryContext, type SortKey } from 'wdc-persistence-memory';
import { sortKeyOf } from '../base/collation_cache';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { tableIndex } from '../base/table_index';
import { CategoryRepositoryImpl } from '../category/category_repository_impl';
import { StockLevelRepositoryImpl } from '../stock_level/stock_level_repository_impl';
import { SupplierRepositoryImpl } from '../supplier/supplier_repository_impl';
import type { StoredRow } from '../tables';
import { stockOf, stockStatus, stockSums } from './product_stock_memory';
import { categorySearchOf, categorySortOf, nameSortOf, productSearchOf, skuSortOf } from './product_texts_memory';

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
    .setOrdering((criteria, ctx) => ProductRepositoryImpl.orderingOf(criteria, ctx))
    .addI64('id',      (r) => r.id)
    .addStr('sku',     (r) => r.sku)
    .addStr('ean',     (r) => r.ean)
    .addStr('name',    (r, ctx) => translated(r, 'name', ctx))
    .addStr('line',    (r, ctx) => translated(r, 'line', ctx))
    .addJson('tags',   (r) => r.tags, [])
    .addI32('price',   (r) => r.price)
    .addI32('cost',    (r) => r.cost)
    .addBit('active',  (r) => r.active)
    // derived, read-only: the sums of the stock levels (of the criteria's unit, the query's ambient)
    .addI32('stock',   (r, ctx) => stockOf(r, ctx).quantity)
    .addI32('minimum', (r, ctx) => stockOf(r, ctx).minimum)
    .lazy((qb) => qb
      .addBeanField    ('category',    CategoryRepositoryImpl,   { parent: (r) => r.categoryId, child: (r) => r.id        }, (k) => k.addI64('id', (r) => r.categoryId))
      .addBeanField    ('supplier',    SupplierRepositoryImpl,   { parent: (r) => r.supplierId, child: (r) => r.id        }, (k) => k.addI64('id', (r) => r.supplierId))
      .addBeanListField('stockLevels', StockLevelRepositoryImpl, { parent: (r) => r.id,         child: (r) => r.productId }))
    .lazy((qb) => ProductRepositoryImpl.applyConditions(qb))
    .build();

  /**
   * The requested ordering (`ProductCriteria.orderBy`: `PRODUCT_ORDER_FIELDS` terms, `categoryName:asc,price:desc`),
   * always with the key as tie-breaker; none: by key. The texts by their sort keys (empty: last ascending), `stock` by
   * the sum of the criteria's unit (the query's ambient).
   */
  static orderingOf(criteria: unknown, ctx: MemoryQueryContext): SortKey<ProductRow>[] {
    if (!(criteria instanceof ProductCriteria) || !criteria.orderBy) return [MemoryOrder.asc((r) => r.id)];
    const keys = productOrderTerms(criteria.orderBy).map(({ field, desc }) => {
      const get = ProductRepositoryImpl.sortValue(field, ctx);
      return desc ? MemoryOrder.desc(get) : MemoryOrder.asc(get);
    });
    return [...keys, MemoryOrder.asc((r) => r.id)];
  }

  /**
   * The value a field sorts by. The texts' keys are cached per row (`product_texts_memory.ts`) and read once per row in
   * this query (the sort compares each row many times).
   */
  static sortValue(field: string, ctx: MemoryQueryContext): (r: ProductRow) => unknown {
    const { categories, suppliers } = ctx.ambient.db.tables;
    const once = (key: (r: ProductRow) => unknown) => {
      const keys = new Map<ProductRow, unknown>();
      return (r: ProductRow) => {
        let value = keys.get(r);
        if (value === undefined) keys.set(r, (value = key(r)));
        return value;
      };
    };
    switch (field) {
      case 'sku':
        return once((r) => skuSortOf(r, ctx));
      case 'name':
        return once((r) => nameSortOf(r, ctx));
      case 'categoryName':
        return once((r) => {
          const category = r.categoryId == null ? undefined : categories.get(r.categoryId);
          return category ? categorySortOf(category, ctx) : null;
        });
      case 'supplierName':
        return once((r) => sortKeyOf(r.supplierId == null ? null : suppliers.get(r.supplierId)?.name));
      case 'price':
        return (r) => r.price;
      case 'cost':
        return (r) => r.cost;
      case 'stock': {
        const sums = stockSums(ctx);
        return (r) => sums(r).quantity;
      }
      case 'active':
        return (r) => r.active;
      default:
        return (r) => r.id;
    }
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
      .addCriterion('active', (r) => r.active)
      .addCriterion('price', (r) => r.price)
      // every tag (the JSON list holds each requested one)
      .addCriterionCondition('tags', (criterion: Criterion<unknown, unknown>) => {
        if (!criterion.isSet()) return null;
        const tags = (criterion as ContainsAllCriterion<unknown, string>).values();
        const holds = (r: ProductRow, tag: string) => (r.tags ?? []).includes(tag);
        return criterion.disjunctive() ? (r) => tags.some((t) => holds(r, t)) : (r) => tags.every((t) => holds(r, t));
      })
      // every word in the name (in the language), the SKU, the EAN or the category's name (in the language), normalized
      .addCriterionCondition('search', (criterion: Criterion<unknown, unknown>, ctx) => {
        if (!criterion.isSet()) return null;
        const words = (criterion as WordsCriterion<unknown>).values();
        const { categories } = ctx.ambient.db.tables;
        return (r) => {
          const own = productSearchOf(r, ctx);
          const category = r.categoryId == null ? undefined : categories.get(r.categoryId);
          const categoryText = category ? categorySearchOf(category, ctx) : '';
          const found = (word: string) => own.includes(word) || categoryText.includes(word);
          return criterion.disjunctive() ? words.some(found) : words.every(found);
        };
      })
      // derived: the stock's status and alert, over the sums of the criteria's unit (the query's ambient)
      .addCriterionCondition('stockStatus', (criterion: Criterion<unknown, unknown>, ctx) => {
        if (!criterion.isSet()) return null;
        const sums = stockSums(ctx);
        return MemoryCriterionTranslator.translate((r: ProductRow) => stockStatus(sums(r)), criterion);
      })
      .addCriterionCondition('alert', (criterion: Criterion<unknown, unknown>, ctx) => {
        if (!criterion.isSet()) return null;
        const sums = stockSums(ctx);
        return MemoryCriterionTranslator.translate((r: ProductRow) => stockStatus(sums(r)) !== 'ok', criterion);
      });
  }

  // :: ProductRepository

  newProjection(): Product {
    return ProductRepository.newProjection();
  }

  fetchById(id: number, projection?: Product | null): Promise<Product | null> {
    return ProductRepository.fetchById(this, id, projection);
  }

  async count(criteria: ProductCriteria): Promise<number> {
    return ProductRepositoryImpl.QUERY.count(criteria, {
      projection: criteria?.projection,
      ...this.options(undefined, { stockUnitId: criteria?.stockUnitId }),
    });
  }

  async fetch(criteria: ProductCriteria, offset = 0, limit = 0): Promise<Product[]> {
    const projection = MemoryRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return ProductRepositoryImpl.QUERY.fetch(criteria, projection, { offset, limit, ...this.options(undefined, { stockUnitId: criteria?.stockUnitId }) });
  }

  /** The page and the total in one pass over the rows (the products list). */
  override async fetchAndCount(criteria: ProductCriteria, offset = 0, limit = 0): Promise<Counted<Product>> {
    const projection = MemoryRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return ProductRepositoryImpl.QUERY.fetchAndCount(criteria, projection, {
      offset,
      limit,
      ...this.options(undefined, { stockUnitId: criteria?.stockUnitId }),
    });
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
