/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The products over SQL: translatable name and line, the tags as a JSON value; their category, supplier and stock
 * levels as relations.
 */
import { Product, ProductCriteria, ProductRepository } from 'petshop-backend-domain';
import { InvalidRequestException, Repository, RowCap } from 'wdc-framework-domain';
import {
  CriterionTranslator,
  deleteFrom,
  insertInto,
  JsonQueryBuilder,
  nextval,
  noCondition,
  select,
  selectOne,
  update,
  type Condition,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type SortField,
} from 'wdc-framework-sql';
import { SqlRepositoryBase, type TranslatedColumns } from '../base/sql_repository_base';
import { CategoryRepositoryImpl } from '../category/category_repository_impl';
import { EN_STOCK_LEVEL } from '../stock_level/en_stock_level';
import { StockLevelRepositoryImpl } from '../stock_level/stock_level_repository_impl';
import { SupplierRepositoryImpl } from '../supplier/supplier_repository_impl';
import { EN_PRODUCT, SQ_PRODUCT, type EnProduct } from './en_product';

const changed = Repository.changed;
const { json, jsonText, translated } = SqlRepositoryBase;
const nameOf = (t: EnProduct): TranslatedColumns => [t.NAME, t.NAME_PT, t.NAME_IT];
const lineOf = (t: EnProduct): TranslatedColumns => [t.LINE, t.LINE_PT, t.LINE_IT];

export class ProductRepositoryImpl extends SqlRepositoryBase<Product, ProductCriteria, number> implements ProductRepository {
  static readonly QUERY: JsonQuery<Product, EnProduct> = new JsonQueryBuilder<Product, EnProduct>()
    .setAlias('pr')
    .setBeanFactory(() => new Product())
    .setTableFactory((alias) => EN_PRODUCT.as(alias))
    .setOrdering((t, criteria) => ProductRepositoryImpl.orderingOf(t, criteria))
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (t) => t.ID,
    )
    .addStr(
      'sku',
      (b) => b.sku,
      (b, v) => (b.sku = v),
      (t) => t.SKU,
    )
    .addStr(
      'ean',
      (b) => b.ean,
      (b, v) => (b.ean = v),
      (t) => t.EAN,
    )
    .addStr(
      'name',
      (b) => b.name,
      (b, v) => (b.name = v),
      (t) => translated(nameOf(t)),
    )
    .addStr(
      'line',
      (b) => b.line,
      (b, v) => (b.line = v),
      (t) => translated(lineOf(t)),
    )
    .addStr(
      'tags',
      (b) => (b.tags == null ? undefined : '[]'),
      (b, v) => (b.tags = json(v)),
      (t) => jsonText(t.TAGS),
    )
    .addI32(
      'price',
      (b) => b.price,
      (b, v) => (b.price = v),
      (t) => t.PRICE,
    )
    .addI32(
      'cost',
      (b) => b.cost,
      (b, v) => (b.cost = v),
      (t) => t.COST,
    )
    .addBit(
      'active',
      (b) => b.active,
      (b, v) => (b.active = v),
      (t) => t.ACTIVE,
    )
    .lazy((qb) => {
      qb.addBeanField(
        'category',
        (b) => b.category,
        (b, v) => (b.category = v),
        CategoryRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().CATEGORY_ID), CategoryRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.CATEGORY_ID),
      );
      qb.addBeanField(
        'supplier',
        (b) => b.supplier,
        (b, v) => (b.supplier = v),
        SupplierRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().SUPPLIER_ID), SupplierRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.SUPPLIER_ID),
      );
      qb.addBeanListField(
        'stockLevels',
        (b) => b.stockLevels,
        (b, v) => (b.stockLevels = v),
        StockLevelRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().PRODUCT_ID.eq(cq.getSuperTable().ID), StockLevelRepositoryImpl.applyConditions(cq)),
      );
    })
    .build();

  /** No ordering provisioned: by key. */
  static orderingOf(t: EnProduct, criteria: unknown): SortField[] {
    if (criteria instanceof ProductCriteria && criteria.orderBy) throw new InvalidRequestException(`products: unknown order: ${criteria.orderBy}`);
    return [t.ID.asc()];
  }

  // :: Conditions (also for the mappings that filter a collection of products: a category's, a supplier's)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnProduct>): Condition {
    return cq.criteria instanceof ProductCriteria ? ProductRepositoryImpl.conditions(cq.getChildTable(), cq.criteria) : noCondition();
  }

  static conditions(t: EnProduct, criteria: ProductCriteria | null | undefined): Condition {
    return new ApplyConditions(t).apply(criteria);
  }

  // :: ProductRepository

  newProjection(): Product {
    return ProductRepository.newProjection();
  }

  fetchById(id: number, projection?: Product | null): Promise<Product | null> {
    return ProductRepository.fetchById(this, id, projection);
  }

  count(criteria: ProductCriteria): Promise<number> {
    return this.countWhere(EN_PRODUCT, (t) => ProductRepositoryImpl.conditions(t, criteria));
  }

  async fetch(criteria: ProductCriteria, offset = 0, limit = 0): Promise<Product[]> {
    const queryLimit = RowCap.queryLimit(offset, limit);
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    const rows = await this.fetchBeans(ProductRepositoryImpl.QUERY, projection, (t, q) =>
      this.slice(
        t,
        q,
        (x) => x.ID,
        (x) => ProductRepositoryImpl.conditions(x, criteria),
        (x) => ProductRepositoryImpl.orderingOf(x, criteria),
        offset,
        queryLimit,
      ),
    );
    return RowCap.fetched(limit, rows);
  }

  async insert(product: Product): Promise<boolean> {
    product.id ??= await nextval(this.executor, SQ_PRODUCT);
    const step = insertInto(EN_PRODUCT).set(EN_PRODUCT.ID, product.id);
    step.set(EN_PRODUCT.SKU, product.sku ?? '');
    step.set(EN_PRODUCT.EAN, product.ean ?? '');
    this.setTranslated(step, nameOf(EN_PRODUCT), product.name ?? '', true);
    if (product.line != null) this.setTranslated(step, lineOf(EN_PRODUCT), product.line, true);
    if (product.category?.id != null) step.set(EN_PRODUCT.CATEGORY_ID, product.category.id);
    step.set(EN_PRODUCT.TAGS, JSON.stringify(product.tags ?? []));
    step.set(EN_PRODUCT.PRICE, product.price ?? 0);
    step.set(EN_PRODUCT.COST, product.cost ?? 0);
    if (product.supplier?.id != null) step.set(EN_PRODUCT.SUPPLIER_ID, product.supplier.id);
    step.set(EN_PRODUCT.ACTIVE, product.active ?? true);
    return (await this.execute(() => step)) > 0;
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
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (p) => p.ean)) {
      step.set(EN_PRODUCT.EAN, newBean.ean ?? '');
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (p) => p.name)) {
      this.setTranslated(step, nameOf(EN_PRODUCT), newBean.name ?? '', false);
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
    return hasChanges && (await this.execute(() => step.where(EN_PRODUCT.ID.eq(id)))) > 0;
  }

  async delete(criteria: ProductCriteria): Promise<number> {
    // products go by any of their fields, but not by none: empty criteria would delete every product
    if (!SqlRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of Product without any criterion');
    // a product with stock levels stays (the stock is deleted first, by the stock subject)
    const keys = () => select(EN_PRODUCT.ID).from(EN_PRODUCT).where(ProductRepositoryImpl.conditions(EN_PRODUCT, criteria));
    const statement = this.render(() => selectOne().from(EN_STOCK_LEVEL).where(EN_STOCK_LEVEL.PRODUCT_ID.in(keys())).limit(1));
    if ((await this.executor.query(statement.sql, statement.params)).rows.length > 0)
      throw new InvalidRequestException('delete of a Product with stock levels');
    return this.execute(() => deleteFrom(EN_PRODUCT).where(ProductRepositoryImpl.conditions(EN_PRODUCT, criteria)));
  }
}

/** The products' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(readonly t: EnProduct) {}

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
      criteria.name().isSet() ? CriterionTranslator.translate(translated(nameOf(t)), criteria.name()) : null,
      CriterionTranslator.translate(t.ACTIVE, criteria.active()),
      CriterionTranslator.anyOf(criteria.anyOf() as ProductCriteria[], (group) => this.apply(group)),
    ]);
  }
}
