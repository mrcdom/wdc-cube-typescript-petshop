/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The products over SQL: translatable name and line (`product_columns.ts`), the tags as a JSON value; their category,
 * supplier and stock levels as relations; the derived stock (the level of the criteria's unit, or the totals of every
 * unit stored on the product: `product_stock_sql.ts`). The criteria's conditions are in `product_conditions.ts`, the
 * ordering in `product_ordering.ts` (what the list orders by on another table is joined on demand, `JsonJoin`).
 */
import { Product, ProductCriteria, ProductRepository, type ProductDistinctField, type ProductPanel, type ProductPanelAsk } from 'petshop-backend-domain';
import { InvalidRequestException, Repository, type Counted, type DistinctValues, type DistinctValuesOptions } from 'wdc-persistence-domain';
import {
  and,
  deleteFrom,
  insertInto,
  JsonQueryBuilder,
  nextval,
  noCondition,
  select,
  selectOne,
  update,
  type Condition,
  type Field,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type SortField,
  type QueryContext,
} from 'wdc-persistence-sql';
import { SqlRepositoryBase } from '../base/sql_repository_base';
import { CategoryRepositoryImpl } from '../category/category_repository_impl';
import { EN_STOCK_LEVEL } from '../stock_level/en_stock_level';
import { StockLevelRepositoryImpl } from '../stock_level/stock_level_repository_impl';
import { SupplierRepositoryImpl } from '../supplier/supplier_repository_impl';
import { EN_PRODUCT, SQ_PRODUCT, type EnProduct } from './en_product';
import { collatedNameOf, lineOf, nameOf } from './product_columns';
import { ProductConditions } from './product_conditions';
import { productDistinctValues } from './product_distinct_values';
import { productOrdering, productSortValue } from './product_ordering';
import { stockMinimum, stockQuantity } from './product_stock_sql';

const changed = Repository.changed;
const { translated, setCollated } = SqlRepositoryBase;

export class ProductRepositoryImpl extends SqlRepositoryBase<Product, ProductCriteria, number> implements ProductRepository {
  // prettier-ignore
  static readonly QUERY: JsonQuery<Product, EnProduct> = new JsonQueryBuilder<Product, EnProduct>()
    .setAlias('pr')
    .setBeanFactory(() => new Product())
    .setTableFactory((alias) => EN_PRODUCT.as(alias))
    .setOrdering((t, criteria, ctx) => ProductRepositoryImpl.orderingOf(t, criteria, ctx))
    .addI64('id',      (t) => t.ID)
    .addStr('sku',     (t) => t.SKU)
    .addStr('ean',     (t) => t.EAN)
    .addStr('name',    (t, ctx) => translated(nameOf(t), ctx))
    .addStr('line',    (t, ctx) => translated(lineOf(t), ctx))
    .addJson('tags',   (t) => t.TAGS)
    .addI32('price',   (t) => t.PRICE)
    .addI32('cost',    (t) => t.COST)
    .addBit('active',  (t) => t.ACTIVE)
    // derived, read-only: the unit's level (the criteria's, the query's ambient) or the stored totals of every unit
    .addI32('stock',   (t, ctx) => stockQuantity(t, ctx))
    .addI32('minimum', (t, ctx) => stockMinimum(t, ctx))
    .lazy((qb) => qb
      .addBeanField    ('category',    CategoryRepositoryImpl,   (cq) => cq.child.ID.eq(cq.parent.CATEGORY_ID), (k) => k.addI64('id', (t) => t.CATEGORY_ID))
      .addBeanField    ('supplier',    SupplierRepositoryImpl,   (cq) => cq.child.ID.eq(cq.parent.SUPPLIER_ID), (k) => k.addI64('id', (t) => t.SUPPLIER_ID))
      .addBeanListField('stockLevels', StockLevelRepositoryImpl, (cq) => cq.child.PRODUCT_ID.eq(cq.parent.ID)))
    .build();

  /** The requested ordering (`product_ordering.ts`), always with the key as tie-breaker; none: by key. */
  static orderingOf(t: EnProduct, criteria: unknown, ctx: QueryContext): SortField[] {
    return productOrdering(t, criteria, ctx);
  }

  /** The value a field sorts by (`product_ordering.ts`). */
  static sortValue(t: EnProduct, field: string, ctx: QueryContext): Field<unknown> {
    return productSortValue(t, field, ctx);
  }

  // :: Conditions (also for the mappings that filter a collection of products: a category's, a supplier's)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnProduct>): Condition {
    return cq.criteria instanceof ProductCriteria ? ProductRepositoryImpl.conditions(cq.child, cq.criteria, cq.ctx) : noCondition();
  }

  static conditions(t: EnProduct, criteria: ProductCriteria | null | undefined, ctx: QueryContext): Condition {
    return new ProductConditions(t, ctx).apply(criteria);
  }

  // :: ProductRepository

  newProjection(): Product {
    return ProductRepository.newProjection();
  }

  fetchById(id: number, projection?: Product | null): Promise<Product | null> {
    return ProductRepository.fetchById(this, id, projection);
  }

  count(criteria: ProductCriteria): Promise<number> {
    return this.countWhere(ProductRepositoryImpl.QUERY, (t, ctx) => ProductRepositoryImpl.conditions(t, criteria, ctx), undefined, criteria?.projection, {
      stockUnitId: criteria?.stockUnitId,
    });
  }

  /** One count of each case with the criteria (`CountEachRepository`; the group is the index's), under the criteria's unit. */
  countEach<K extends string>(criteria: ProductCriteria, cases: { readonly [P in K]: ProductCriteria }): Promise<Record<K, number>> {
    // prettier-ignore
    return SqlRepositoryBase.countsOfCases(cases, (which) => this.countWhere(
      ProductRepositoryImpl.QUERY,
      (t, ctx) => and(ProductRepositoryImpl.conditions(t, criteria, ctx), ProductRepositoryImpl.conditions(t, which, ctx)),
      undefined,
      criteria?.projection,
      { stockUnitId: criteria?.stockUnitId },
    ));
  }

  fetch(criteria: ProductCriteria, offset = 0, limit = 0): Promise<Product[]> {
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return this.fetchWhere(
      ProductRepositoryImpl.QUERY,
      projection,
      (t, ctx) => ProductRepositoryImpl.conditions(t, criteria, ctx),
      (t, ctx) => ProductRepositoryImpl.orderingOf(t, criteria, ctx),
      offset,
      limit,
      undefined,
      { stockUnitId: criteria?.stockUnitId },
    );
  }

  /** The page and the total in one statement (the products list). */
  override fetchAndCount(criteria: ProductCriteria, offset = 0, limit = 0): Promise<Counted<Product>> {
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return this.fetchAndCountWhere(
      ProductRepositoryImpl.QUERY,
      projection,
      (t, ctx) => ProductRepositoryImpl.conditions(t, criteria, ctx),
      (t, ctx) => ProductRepositoryImpl.orderingOf(t, criteria, ctx),
      offset,
      limit,
      undefined,
      { stockUnitId: criteria?.stockUnitId },
    );
  }

  /** The domains of the list's panel and search box (`ProductListRepository`): `product_distinct_values.ts`. */
  distinctValues(field: string, criteria: ProductCriteria | null | undefined, options: DistinctValuesOptions): Promise<DistinctValues> {
    return productDistinctValues(field, criteria, options, { ...this.options(undefined, { stockUnitId: criteria?.stockUnitId }), executor: this.executor });
  }

  /** The panel's reads under one criteria (`ProductListRepository.panelOf`): each one apart, side by side. */
  async panelOf<F extends ProductDistinctField, K extends string>(criteria: ProductCriteria, ask: ProductPanelAsk<F, K>): Promise<ProductPanel<F, K>> {
    const [values, counts] = await Promise.all([
      Promise.all(ask.fields.map((field) => this.distinctValues(field, criteria, ask.options))),
      this.countEach(criteria, ask.cases),
    ]);
    return { values: Object.fromEntries(ask.fields.map((field, i) => [field, values[i]!])) as Record<F, DistinctValues>, counts };
  }

  async insert(product: Product): Promise<boolean> {
    product.id ??= await nextval(this.executor, SQ_PRODUCT);
    const step = insertInto(EN_PRODUCT).set(EN_PRODUCT.ID, product.id);
    step.set(EN_PRODUCT.SKU, product.sku ?? '');
    setCollated(step, { sort: EN_PRODUCT.SKU_SORT }, product.sku);
    step.set(EN_PRODUCT.EAN, product.ean ?? '');
    this.setTranslated(step, nameOf(EN_PRODUCT), product.name ?? '', true, collatedNameOf(EN_PRODUCT));
    if (product.line != null) this.setTranslated(step, lineOf(EN_PRODUCT), product.line, true);
    if (product.category?.id != null) step.set(EN_PRODUCT.CATEGORY_ID, product.category.id);
    step.set(EN_PRODUCT.TAGS, JSON.stringify(product.tags ?? []));
    step.set(EN_PRODUCT.PRICE, product.price ?? 0);
    step.set(EN_PRODUCT.COST, product.cost ?? 0);
    if (product.supplier?.id != null) step.set(EN_PRODUCT.SUPPLIER_ID, product.supplier.id);
    step.set(EN_PRODUCT.ACTIVE, product.active ?? true);
    const inserted = (await this.execute(step)) > 0;
    if (inserted) await this.changed('products', [product.id]);
    return inserted;
  }

  async update(newBean: Product, oldBean?: Product | null, projection?: Product | null): Promise<boolean> {
    const id = SqlRepositoryBase.requireKey(newBean?.id, 'update of Product');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    const step = update(EN_PRODUCT).set(EN_PRODUCT.ID, id);
    let hasChanges = false;
    if (changed(newBean, oldBean, projection, (p) => p.sku)) {
      step.set(EN_PRODUCT.SKU, newBean.sku ?? '');
      setCollated(step, { sort: EN_PRODUCT.SKU_SORT }, newBean.sku);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (p) => p.ean)) {
      step.set(EN_PRODUCT.EAN, newBean.ean ?? '');
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (p) => p.name)) {
      this.setTranslated(step, nameOf(EN_PRODUCT), newBean.name ?? '', false, collatedNameOf(EN_PRODUCT));
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (p) => p.line)) {
      this.setTranslated(step, lineOf(EN_PRODUCT), newBean.line ?? null, false);
      hasChanges = true;
    }
    const moved = changed(newBean, oldBean, projection, (p) => p.category?.id);
    if (moved) {
      step.set(EN_PRODUCT.CATEGORY_ID, newBean.category?.id ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (p) => p.tags)) {
      step.set(EN_PRODUCT.TAGS, JSON.stringify(newBean.tags ?? []));
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (p) => p.price)) {
      step.set(EN_PRODUCT.PRICE, newBean.price ?? 0);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (p) => p.cost)) {
      step.set(EN_PRODUCT.COST, newBean.cost ?? 0);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (p) => p.supplier?.id)) {
      step.set(EN_PRODUCT.SUPPLIER_ID, newBean.supplier?.id ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (p) => p.active)) {
      step.set(EN_PRODUCT.ACTIVE, newBean.active ?? true);
      hasChanges = true;
    }
    const updated = hasChanges && (await this.execute(step.where(EN_PRODUCT.ID.eq(id)))) > 0;
    if (updated) await this.changed('products', [id]);
    // its sales' items hold the category
    if (updated && moved) await this.changed('productCategories', [id]);
    return updated;
  }

  async delete(criteria: ProductCriteria): Promise<number> {
    // products go by any of their fields, but not by none: empty criteria would delete every product
    if (!SqlRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of Product without any criterion');
    // a product with stock levels stays (the stock is deleted first, by the stock subject)
    const keys = () => {
      const ctx = this.queryContext();
      const t = EN_PRODUCT.as('dk');
      // the select takes the joins the conditions ask for (the unit's level)
      return ctx.attachJoins(select(t.ID).from(t), t).where(ProductRepositoryImpl.conditions(t, criteria, ctx));
    };
    const withStock = await selectOne().from(EN_STOCK_LEVEL).where(EN_STOCK_LEVEL.PRODUCT_ID.in(keys())).limit(1).fetch(this.executor);
    if (withStock.length > 0) throw new InvalidRequestException('delete of a Product with stock levels');
    // the keys the search side deletes, read before they go
    if (this.reporting)
      await this.changed(
        'products',
        (await keys().fetch(this.executor)).map((row) => Number(row['id'])),
      );
    return this.execute(deleteFrom(EN_PRODUCT).where(EN_PRODUCT.ID.in(keys())));
  }
}
