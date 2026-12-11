/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The stock levels over SQL: key product × unit (a composite primary key); no owned child table.
 */
import { StockLevel, StockLevelCriteria, StockLevelRepository, type StockLevelKey, type StockTotals } from 'petshop-backend-domain';
import { InvalidRequestException, Repository, RowCap } from 'wdc-framework-domain';
import {
  condition,
  CriterionTranslator,
  deleteFrom,
  exists,
  insertInto,
  JsonQueryBuilder,
  noCondition,
  select,
  selectOne,
  sql,
  Statement,
  update,
  type Condition,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type RenderContext,
  type Select,
  type SortField,
} from 'wdc-framework-sql';
import { SqlRepositoryBase } from '../base/sql_repository_base';
import { EN_PRODUCT } from '../product/en_product';
import { ProductRepositoryImpl } from '../product/product_repository_impl';
import { UnitRepositoryImpl } from '../unit/unit_repository_impl';
import { EN_STOCK_LEVEL, type EnStockLevel } from './en_stock_level';

const changed = Repository.changed;
const { isoDate } = SqlRepositoryBase;

export class StockLevelRepositoryImpl extends SqlRepositoryBase<StockLevel, StockLevelCriteria, StockLevelKey> implements StockLevelRepository {
  static readonly QUERY: JsonQuery<StockLevel, EnStockLevel> = new JsonQueryBuilder<StockLevel, EnStockLevel>()
    .setAlias('sl')
    .setBeanFactory(() => new StockLevel())
    .setTableFactory((alias) => EN_STOCK_LEVEL.as(alias))
    .setOrdering((t, criteria) => StockLevelRepositoryImpl.orderingOf(t, criteria))
    .setProjectionCheck((projection) => StockLevelRepositoryImpl.checkProjection(projection))
    .addI32(
      'quantity',
      (b) => b.quantity,
      (b, v) => (b.quantity = v),
      (t) => t.QUANTITY,
    )
    .addI32(
      'minimum',
      (b) => b.minimum,
      (b, v) => (b.minimum = v),
      (t) => t.MINIMUM,
    )
    .addStr(
      'batch',
      (b) => b.batch,
      (b, v) => (b.batch = v),
      (t) => t.BATCH,
    )
    .addStr(
      'expires',
      (b) => b.expires,
      (b, v) => (b.expires = v),
      (t) => isoDate(t.EXPIRES),
    )
    .lazy((qb) => {
      qb.addBeanField(
        'product',
        (b) => b.product,
        (b, v) => (b.product = v),
        ProductRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().PRODUCT_ID), ProductRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.PRODUCT_ID),
      );
      qb.addBeanField(
        'unit',
        (b) => b.unit,
        (b, v) => (b.unit = v),
        UnitRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().UNIT_ID), UnitRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.UNIT_ID),
      );
    })
    .build();

  /** A level's product does not bring the product's levels again. */
  static checkProjection(projection: StockLevel): void {
    if ((projection.product?.stockLevels?.length ?? 0) > 0)
      throw new InvalidRequestException("The product of a stock level does not bring the product's levels again");
  }

  /** No ordering provisioned: by key (product, then unit). */
  static orderingOf(t: EnStockLevel, _criteria: unknown): SortField[] {
    return [t.PRODUCT_ID.asc(), t.UNIT_ID.asc()];
  }

  // :: Conditions (also for the mappings that filter a collection of levels: a product's)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnStockLevel>): Condition {
    return cq.criteria instanceof StockLevelCriteria ? StockLevelRepositoryImpl.conditions(cq.getChildTable(), cq.criteria) : noCondition();
  }

  static conditions(t: EnStockLevel, criteria: StockLevelCriteria | null | undefined): Condition {
    return new ApplyConditions(t).apply(criteria);
  }

  // :: StockLevelRepository

  newProjection(): StockLevel {
    return StockLevelRepository.newProjection();
  }

  fetchById(id: StockLevelKey, projection?: StockLevel | null): Promise<StockLevel | null> {
    return StockLevelRepository.fetchById(this, id, projection);
  }

  count(criteria: StockLevelCriteria): Promise<number> {
    return this.countWhere(EN_STOCK_LEVEL, (t) => StockLevelRepositoryImpl.conditions(t, criteria));
  }

  /**
   * The slice is cut over the composite key, as `slice` does over a single one: the subquery reads only the key
   * (filtered, ordered, `LIMIT`/`OFFSET`) and the projection is computed for the rows that stay.
   */
  async fetch(criteria: StockLevelCriteria, offset = 0, limit = 0): Promise<StockLevel[]> {
    const queryLimit = RowCap.queryLimit(offset, limit);
    const projection = criteria?.projection ?? this.newProjection();
    const rows = await this.fetchBeans(StockLevelRepositoryImpl.QUERY, projection, (t, q) => {
      const k = t.as(`${t.qualifier}_key`);
      const keys = select(k.PRODUCT_ID, k.UNIT_ID)
        .from(k)
        .where(StockLevelRepositoryImpl.conditions(k, criteria))
        .orderBy(StockLevelRepositoryImpl.orderingOf(k, criteria))
        .limit(queryLimit);
      if (offset > 0) keys.offset(offset);
      q.where(condition`(${t.PRODUCT_ID}, ${t.UNIT_ID}) IN (${keys})`);
      q.orderBy(StockLevelRepositoryImpl.orderingOf(t, criteria));
    });
    return RowCap.fetched(limit, rows);
  }

  async totalsByProduct(criteria: StockLevelCriteria): Promise<StockTotals[]> {
    const t = EN_STOCK_LEVEL.as('sl');
    const sums = select(
      t.PRODUCT_ID,
      sql`sum(${t.QUANTITY})`.as('quantity'),
      sql`sum(${t.MINIMUM})`.as('minimum'),
      sql`sum(greatest(${t.QUANTITY}, 0))`.as('positive'),
    )
      .from(t)
      .where(StockLevelRepositoryImpl.conditions(t, criteria));
    const statement = this.render(() => new GroupedByProduct(sums, t));
    const { rows } = await this.executor.query(statement.sql, statement.params);
    return rows.map((row) => ({
      productId: Number(row['product_id']),
      quantity: Number(row['quantity']),
      minimum: Number(row['minimum']),
      positive: Number(row['positive']),
    }));
  }

  async insert(level: StockLevel): Promise<boolean> {
    const key = StockLevelRepositoryImpl.keyOf(level, 'insert of StockLevel');
    const step = insertInto(EN_STOCK_LEVEL).set(EN_STOCK_LEVEL.PRODUCT_ID, key.productId).set(EN_STOCK_LEVEL.UNIT_ID, key.unitId);
    step.set(EN_STOCK_LEVEL.QUANTITY, level.quantity ?? 0);
    step.set(EN_STOCK_LEVEL.MINIMUM, level.minimum ?? 0);
    step.set(EN_STOCK_LEVEL.BATCH, level.batch ?? '');
    if (level.expires != null) step.set(EN_STOCK_LEVEL.EXPIRES, level.expires);
    return (await this.execute(() => step)) > 0;
  }

  async update(newBean: StockLevel, oldBean?: StockLevel | null, projection?: StockLevel | null): Promise<boolean> {
    const key = StockLevelRepositoryImpl.keyOf(newBean, 'update of StockLevel');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    const step = update(EN_STOCK_LEVEL).set(EN_STOCK_LEVEL.PRODUCT_ID, key.productId);
    let hasChanges = false;
    if (changed(newBean, oldBean, projection, (l) => l.quantity)) {
      step.set(EN_STOCK_LEVEL.QUANTITY, newBean.quantity ?? 0);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (l) => l.minimum)) {
      step.set(EN_STOCK_LEVEL.MINIMUM, newBean.minimum ?? 0);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (l) => l.batch)) {
      step.set(EN_STOCK_LEVEL.BATCH, newBean.batch ?? '');
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (l) => l.expires)) {
      step.set(EN_STOCK_LEVEL.EXPIRES, newBean.expires ?? null);
      hasChanges = true;
    }
    if (!hasChanges) return false;
    return (await this.execute(() => step.where(EN_STOCK_LEVEL.PRODUCT_ID.eq(key.productId), EN_STOCK_LEVEL.UNIT_ID.eq(key.unitId)))) > 0;
  }

  async delete(criteria: StockLevelCriteria): Promise<number> {
    if (!SqlRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of StockLevel without any criterion');
    return this.execute(() => deleteFrom(EN_STOCK_LEVEL).where(StockLevelRepositoryImpl.conditions(EN_STOCK_LEVEL, criteria)));
  }

  /** The key of a level (`product.id` × `unit.id`): both required. */
  static keyOf(level: StockLevel | null | undefined, what: string): StockLevelKey {
    return {
      productId: SqlRepositoryBase.requireKey(level?.product?.id, what),
      unitId: SqlRepositoryBase.requireKey(level?.unit?.id, what),
    };
  }
}

/**
 * A select grouped and ordered by the product: the framework's `Select` has no `GROUP BY` (a gap), so the clause is
 * appended to the rendered select (which has no order of its own).
 */
class GroupedByProduct extends Statement {
  constructor(
    readonly sums: Select,
    readonly t: EnStockLevel,
  ) {
    super();
  }

  render(ctx: RenderContext): string {
    const product = this.t.PRODUCT_ID.render();
    return `${this.sums.render(ctx)} GROUP BY ${product} ORDER BY ${product}`;
  }
}

/** The stock levels' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(readonly t: EnStockLevel) {}

  apply(criteria: StockLevelCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    const { t } = this;
    return CriterionTranslator.and([
      CriterionTranslator.translate(t.PRODUCT_ID, criteria.productId()),
      CriterionTranslator.translate(t.UNIT_ID, criteria.unitId()),
      CriterionTranslator.translate(t.QUANTITY, criteria.quantity()),
      CriterionTranslator.translate(t.EXPIRES, criteria.expires()),
      CriterionTranslator.translate(sql<boolean>`(${t.QUANTITY} <= 0 OR ${t.QUANTITY} < ${t.MINIMUM})`, criteria.alert()),
      this.ofCategory(criteria),
      CriterionTranslator.anyOf(criteria.anyOf() as StockLevelCriteria[], (group) => this.apply(group)),
    ]);
  }

  /** The product's category: the products are another table, with an alias of its own (no query context makes one). */
  private ofCategory(criteria: StockLevelCriteria): Condition | null {
    if (!criteria.categoryId().isSet()) return null;
    const p = EN_PRODUCT.as('product_of_stock_level');
    const onCategory = CriterionTranslator.translate(p.CATEGORY_ID, criteria.categoryId());
    return onCategory === null ? null : exists(selectOne().from(p).where(p.ID.eq(this.t.PRODUCT_ID), onCategory));
  }
}
