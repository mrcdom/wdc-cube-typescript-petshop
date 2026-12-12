/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The products over SQL: translatable name and line, the tags as a JSON value; their category, supplier and stock
 * levels as relations; the derived stock (the level of the criteria's unit, or the totals of every unit stored on the
 * product). The texts sort by their stored sort keys and are searched in their stored search texts (`name_sort`,
 * `name_search`...). What the list filters or orders by on another table (the unit's level, the category's and the
 * supplier's sort keys) is joined on demand (`JsonJoin`): read once per query, not once per product.
 */
import { Product, ProductCriteria, ProductRepository, productOrderTerms } from 'petshop-backend-domain';
import { InvalidRequestException, Repository, type Counted } from 'wdc-persistence-domain';
import {
  and,
  condition,
  CriterionTranslator,
  deleteFrom,
  insertInto,
  JsonJoin,
  JsonQueryBuilder,
  nextval,
  noCondition,
  or,
  select,
  selectOne,
  sql,
  update,
  type Condition,
  type Field,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type SortField,
  type QueryContext,
} from 'wdc-persistence-sql';
import { SqlRepositoryBase, type TranslatedCollated, type TranslatedColumns } from '../base/sql_repository_base';
import { CategoryRepositoryImpl } from '../category/category_repository_impl';
import { EN_CATEGORY, type EnCategory } from '../category/en_category';
import { EN_SUPPLIER } from '../supplier/en_supplier';
import { EN_STOCK_LEVEL } from '../stock_level/en_stock_level';
import { StockLevelRepositoryImpl } from '../stock_level/stock_level_repository_impl';
import { SupplierRepositoryImpl } from '../supplier/supplier_repository_impl';
import { EN_PRODUCT, SQ_PRODUCT, type EnProduct } from './en_product';
import { stockMinimum, stockQuantity, stockStatus } from './product_stock_sql';

const changed = Repository.changed;
const { translated, translatedOf, setCollated } = SqlRepositoryBase;
const nameOf = (t: EnProduct): TranslatedColumns => [t.NAME, t.NAME_PT, t.NAME_IT];
const lineOf = (t: EnProduct): TranslatedColumns => [t.LINE, t.LINE_PT, t.LINE_IT];
/** The stored sort keys and search texts of the name's columns. */
const collatedNameOf = (t: EnProduct): TranslatedCollated => [
  { sort: t.NAME_SORT, search: t.NAME_SEARCH },
  { sort: t.NAME_PT_SORT, search: t.NAME_PT_SEARCH },
  { sort: t.NAME_IT_SORT, search: t.NAME_IT_SEARCH },
];
/** The sort keys and search texts in the query's language (`translatedOf`). */
const nameSortOf = (t: EnProduct): TranslatedColumns => [t.NAME_SORT, t.NAME_PT_SORT, t.NAME_IT_SORT];
const nameSearchOf = (t: EnProduct): TranslatedColumns => [t.NAME_SEARCH, t.NAME_PT_SEARCH, t.NAME_IT_SEARCH];
const categorySortOf = (c: EnCategory): TranslatedColumns => [c.NAME_SORT, c.NAME_PT_SORT, c.NAME_IT_SORT];
const categorySearchOf = (c: EnCategory): TranslatedColumns => [c.NAME_SEARCH, c.NAME_PT_SEARCH, c.NAME_IT_SEARCH];

/** The product's category and supplier, joined where the list orders by their names. */
const CATEGORY = new JsonJoin('category', (t: EnProduct, _ctx, alias) => {
  const c = EN_CATEGORY.as(alias);
  return { table: c, on: c.ID.eq(t.CATEGORY_ID) };
});
const SUPPLIER = new JsonJoin('supplier', (t: EnProduct, _ctx, alias) => {
  const s = EN_SUPPLIER.as(alias);
  return { table: s, on: s.ID.eq(t.SUPPLIER_ID) };
});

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

  /**
   * The requested ordering (`ProductCriteria.orderBy`: `PRODUCT_ORDER_FIELDS` terms, `categoryName:asc,price:desc`),
   * always with the key as tie-breaker; none: by key. The texts by their stored sort keys (`NULL`, an empty text: last
   * ascending), in the query's language; `stock` by the criteria's unit's level (the query's ambient) or the stored
   * totals. The unit's level and the category's and supplier's keys come from joins, made only when the ordering asks
   * for them.
   */
  static orderingOf(t: EnProduct, criteria: unknown, ctx: QueryContext): SortField[] {
    if (!(criteria instanceof ProductCriteria) || !criteria.orderBy) return [t.ID.asc()];
    const fields = productOrderTerms(criteria.orderBy).map(({ field, desc }) => {
      const expr = ProductRepositoryImpl.sortValue(t, field, ctx);
      return desc ? expr.desc() : expr.asc();
    });
    return [...fields, t.ID.asc()];
  }

  /** The value a field sorts by. */
  static sortValue(t: EnProduct, field: string, ctx: QueryContext): Field<unknown> {
    switch (field) {
      case 'sku':
        return t.SKU_SORT;
      case 'name':
        return translatedOf(nameSortOf(t), ctx);
      case 'categoryName':
        return translatedOf(categorySortOf(ctx.join(t, CATEGORY)), ctx);
      case 'supplierName':
        return ctx.join(t, SUPPLIER).NAME_SORT;
      case 'price':
        return t.PRICE;
      case 'cost':
        return t.COST;
      case 'stock':
        return stockQuantity(t, ctx);
      case 'active':
        return t.ACTIVE;
      default:
        return t.ID;
    }
  }

  // :: Conditions (also for the mappings that filter a collection of products: a category's, a supplier's)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnProduct>): Condition {
    return cq.criteria instanceof ProductCriteria ? ProductRepositoryImpl.conditions(cq.child, cq.criteria, cq.ctx) : noCondition();
  }

  static conditions(t: EnProduct, criteria: ProductCriteria | null | undefined, ctx: QueryContext): Condition {
    return new ApplyConditions(t, ctx).apply(criteria);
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

  async insert(product: Product): Promise<boolean> {
    product.id ??= await nextval(this.executor, SQ_PRODUCT);
    const step = insertInto(EN_PRODUCT).set(EN_PRODUCT.ID, product.id);
    step.set(EN_PRODUCT.SKU, product.sku ?? '');
    setCollated(step, { sort: EN_PRODUCT.SKU_SORT, search: EN_PRODUCT.SKU_SEARCH }, product.sku);
    step.set(EN_PRODUCT.EAN, product.ean ?? '');
    setCollated(step, { search: EN_PRODUCT.EAN_SEARCH }, product.ean);
    this.setTranslated(step, nameOf(EN_PRODUCT), product.name ?? '', true, collatedNameOf(EN_PRODUCT));
    if (product.line != null) this.setTranslated(step, lineOf(EN_PRODUCT), product.line, true);
    if (product.category?.id != null) step.set(EN_PRODUCT.CATEGORY_ID, product.category.id);
    step.set(EN_PRODUCT.TAGS, JSON.stringify(product.tags ?? []));
    step.set(EN_PRODUCT.PRICE, product.price ?? 0);
    step.set(EN_PRODUCT.COST, product.cost ?? 0);
    if (product.supplier?.id != null) step.set(EN_PRODUCT.SUPPLIER_ID, product.supplier.id);
    step.set(EN_PRODUCT.ACTIVE, product.active ?? true);
    return (await this.execute(step)) > 0;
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
      setCollated(step, { sort: EN_PRODUCT.SKU_SORT, search: EN_PRODUCT.SKU_SEARCH }, newBean.sku);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (p) => p.ean)) {
      step.set(EN_PRODUCT.EAN, newBean.ean ?? '');
      setCollated(step, { search: EN_PRODUCT.EAN_SEARCH }, newBean.ean);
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
    if (changed(newBean, oldBean, projection, (p) => p.category?.id)) {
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
    return hasChanges && (await this.execute(step.where(EN_PRODUCT.ID.eq(id)))) > 0;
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
    return this.execute(deleteFrom(EN_PRODUCT).where(EN_PRODUCT.ID.in(keys())));
  }
}

/** The products' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(
    readonly t: EnProduct,
    readonly ctx: QueryContext,
  ) {}

  apply(criteria: ProductCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    const t = this.t;
    return CriterionTranslator.and([
      CriterionTranslator.translate(t.ID, criteria.productId()),
      CriterionTranslator.translate(t.CATEGORY_ID, criteria.categoryId()),
      CriterionTranslator.translate(t.SUPPLIER_ID, criteria.supplierId()),
      CriterionTranslator.translate(t.SKU, criteria.sku()),
      CriterionTranslator.translate(t.EAN, criteria.ean()),
      // the name in the request's language (as it reads)
      criteria.name().isSet() ? CriterionTranslator.translate(translated(nameOf(t), this.ctx), criteria.name()) : null,
      CriterionTranslator.translate(t.ACTIVE, criteria.active()),
      CriterionTranslator.translate(t.PRICE, criteria.price()),
      this.tags(criteria.tags()),
      this.search(criteria.search()),
      // derived: the stock's status and alert, of the criteria's unit (the query's ambient: its level, joined) or of
      // every unit (the stored totals)
      criteria.stockStatus().isSet() ? CriterionTranslator.translate(this.stockStatus(), criteria.stockStatus()) : null,
      criteria.alert().isSet() ? CriterionTranslator.translate(sql<boolean>`(${this.stockStatus()} <> 'ok')`, criteria.alert()) : null,
      CriterionTranslator.anyOf(criteria.anyOf() as ProductCriteria[], (group) => this.apply(group)),
    ]);
  }

  stockStatus(): Field<string> {
    return stockStatus(this.t, this.ctx);
  }

  /** Each requested tag in the JSON list (`@>`), all of them (`or()`: any). */
  tags(criterion: ReturnType<ProductCriteria['tags']>): Condition | null {
    if (!criterion.isSet()) return null;
    const each = criterion.values().map((tag) => condition`${this.t.TAGS} @> ${JSON.stringify([tag])}::jsonb`);
    return criterion.disjunctive() ? or(...each) : and(...each);
  }

  /**
   * Each word in the stored search text of the name (in the query's language), of the SKU, of the EAN or of the
   * category's name (in the language); all of them (`or()`: any).
   */
  search(criterion: ReturnType<ProductCriteria['search']>): Condition | null {
    if (!criterion.isSet()) return null;
    const { t, ctx } = this;
    const each = criterion.values().map((word) => {
      const c = EN_CATEGORY.as(ctx.alias('wc'));
      const categories = select(c.ID)
        .from(c)
        .where(condition`strpos(${translatedOf(categorySearchOf(c), ctx)}, ${word}) > 0`);
      return or(
        condition`strpos(${translatedOf(nameSearchOf(t), ctx)}, ${word}) > 0`,
        condition`strpos(${t.SKU_SEARCH}, ${word}) > 0`,
        condition`strpos(${t.EAN_SEARCH}, ${word}) > 0`,
        t.CATEGORY_ID.in(categories),
      );
    });
    return criterion.disjunctive() ? or(...each) : and(...each);
  }
}
