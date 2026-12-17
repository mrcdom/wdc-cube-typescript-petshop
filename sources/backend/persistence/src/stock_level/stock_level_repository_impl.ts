/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The stock levels over SQL: key product × unit (a composite primary key); no owned child table. Every write keeps
 * the products' stored totals (`products.stock_total`, `minimum_total`: the sums of every unit's levels) in the same
 * transaction, recomputed for the products it touched.
 */
import { StockLevel, StockLevelCriteria, StockLevelRepository, type StockLevelKey, type StockTotals } from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-persistence-domain';
import {
  CriterionTranslator,
  deleteFrom,
  insertInto,
  JsonQueryBuilder,
  noCondition,
  select,
  sql,
  update,
  type Condition,
  type Field,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type QueryContext,
  type SortField,
} from 'wdc-persistence-sql';
import { EN_PRODUCT } from '../product/en_product';
import { SqlRepositoryBase } from '../base/sql_repository_base';
import { ProductRepositoryImpl } from '../product/product_repository_impl';
import { UnitRepositoryImpl } from '../unit/unit_repository_impl';
import { EN_STOCK_LEVEL, type EnStockLevel } from './en_stock_level';

const changed = Repository.changed;
const { isoDate } = SqlRepositoryBase;

export class StockLevelRepositoryImpl extends SqlRepositoryBase<StockLevel, StockLevelCriteria, StockLevelKey> implements StockLevelRepository {
  // prettier-ignore
  static readonly QUERY: JsonQuery<StockLevel, EnStockLevel> = new JsonQueryBuilder<StockLevel, EnStockLevel>()
    .setAlias('sl')
    .setBeanFactory(() => new StockLevel())
    .setTableFactory((alias) => EN_STOCK_LEVEL.as(alias))
    .setOrdering((t, criteria, ctx) => StockLevelRepositoryImpl.orderingOf(t, criteria, ctx))
    .setProjectionCheck((projection) => StockLevelRepositoryImpl.checkProjection(projection))
    .addI32('quantity', (t) => t.QUANTITY)
    .addI32('minimum',  (t) => t.MINIMUM)
    .addStr('batch',    (t) => t.BATCH)
    .addStr('expires',  (t) => isoDate(t.EXPIRES))
    .lazy((qb) => qb
      .addBeanField('product', ProductRepositoryImpl, (cq) => cq.child.ID.eq(cq.parent.PRODUCT_ID), (k) => k.addI64('id', (t) => t.PRODUCT_ID))
      .addBeanField('unit',    UnitRepositoryImpl,    (cq) => cq.child.ID.eq(cq.parent.UNIT_ID),    (k) => k.addI64('id', (t) => t.UNIT_ID)))
    .build();

  /** A level's product does not bring the product's levels again. */
  static checkProjection(projection: StockLevel): void {
    if ((projection.product?.stockLevels?.length ?? 0) > 0)
      throw new InvalidRequestException("The product of a stock level does not bring the product's levels again");
  }

  /** No ordering provisioned: by key (product, then unit). */
  static orderingOf(t: EnStockLevel, _criteria: unknown, _ctx?: QueryContext): SortField[] {
    return [t.PRODUCT_ID.asc(), t.UNIT_ID.asc()];
  }

  // :: Conditions (also for the mappings that filter a collection of levels: a product's)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnStockLevel>): Condition {
    return cq.criteria instanceof StockLevelCriteria ? StockLevelRepositoryImpl.conditions(cq.child, cq.criteria, cq.ctx) : noCondition();
  }

  static conditions(t: EnStockLevel, criteria: StockLevelCriteria | null | undefined, ctx: QueryContext): Condition {
    return new ApplyConditions(t, ctx).apply(criteria);
  }

  // :: StockLevelRepository

  newProjection(): StockLevel {
    return StockLevelRepository.newProjection();
  }

  fetchById(id: StockLevelKey, projection?: StockLevel | null): Promise<StockLevel | null> {
    return StockLevelRepository.fetchById(this, id, projection);
  }

  count(criteria: StockLevelCriteria): Promise<number> {
    return this.countWhere(StockLevelRepositoryImpl.QUERY, (t, ctx) => StockLevelRepositoryImpl.conditions(t, criteria, ctx), undefined, criteria?.projection);
  }

  /** The slice is cut over the composite key (product, unit) by the library: only the rows that stay are projected. */
  fetch(criteria: StockLevelCriteria, offset = 0, limit = 0): Promise<StockLevel[]> {
    return this.fetchWhere(
      StockLevelRepositoryImpl.QUERY,
      criteria?.projection ?? this.newProjection(),
      (t, ctx) => StockLevelRepositoryImpl.conditions(t, criteria, ctx),
      (t, ctx) => StockLevelRepositoryImpl.orderingOf(t, criteria, ctx),
      offset,
      limit,
    );
  }

  /** Plain columns grouped by `Select.groupBy` (thousands of groups: `aggregate`'s JSON per group would cost more). */
  async totalsByProduct(criteria: StockLevelCriteria): Promise<StockTotals[]> {
    const t = EN_STOCK_LEVEL.as('sl');
    const rows = await select(
      t.PRODUCT_ID,
      sql`sum(${t.QUANTITY})`.as('quantity'),
      sql`sum(${t.MINIMUM})`.as('minimum'),
      sql`sum(greatest(${t.QUANTITY}, 0))`.as('positive'),
    )
      .from(t)
      .where(StockLevelRepositoryImpl.conditions(t, criteria, this.queryContext()))
      .groupBy(t.PRODUCT_ID)
      .orderBy(t.PRODUCT_ID.asc())
      .fetch(this.executor);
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
    const inserted = (await this.execute(step)) > 0;
    await this.keepTotals([key.productId]);
    return inserted;
  }

  async update(newBean: StockLevel, oldBean?: StockLevel | null, projection?: StockLevel | null): Promise<boolean> {
    const key = StockLevelRepositoryImpl.keyOf(newBean, 'update of StockLevel');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    const step = update(EN_STOCK_LEVEL).set(EN_STOCK_LEVEL.PRODUCT_ID, key.productId);
    let hasChanges = false;
    let totalsChange = false;
    if (changed(newBean, oldBean, projection, (l) => l.quantity)) {
      step.set(EN_STOCK_LEVEL.QUANTITY, newBean.quantity ?? 0);
      hasChanges = totalsChange = true;
    }
    if (changed(newBean, oldBean, projection, (l) => l.minimum)) {
      step.set(EN_STOCK_LEVEL.MINIMUM, newBean.minimum ?? 0);
      hasChanges = totalsChange = true;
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
    const updated = (await this.execute(step.where(EN_STOCK_LEVEL.PRODUCT_ID.eq(key.productId), EN_STOCK_LEVEL.UNIT_ID.eq(key.unitId)))) > 0;
    if (updated && totalsChange) await this.keepTotals([key.productId]);
    return updated;
  }

  async delete(criteria: StockLevelCriteria): Promise<number> {
    if (!SqlRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of StockLevel without any criterion');
    const condition = () => StockLevelRepositoryImpl.conditions(EN_STOCK_LEVEL, criteria, this.queryContext());
    // the products whose levels go (their totals are recomputed after)
    const touched = await select(EN_STOCK_LEVEL.PRODUCT_ID).from(EN_STOCK_LEVEL).where(condition()).groupBy(EN_STOCK_LEVEL.PRODUCT_ID).fetch(this.executor);
    const deleted = await this.execute(deleteFrom(EN_STOCK_LEVEL).where(condition()));
    await this.keepTotals(touched.map((row) => Number(row['product_id'])));
    return deleted;
  }

  /**
   * Recomputes the stored totals of the products (`products.stock_total`, `minimum_total`) from their levels, after a
   * write of them: one statement, the sums over the key's index (0 for a product left without levels). The products are
   * reported to the search side (their levels and totals changed).
   */
  private async keepTotals(productIds: readonly number[]): Promise<void> {
    if (productIds.length === 0) return;
    await this.changed('products', productIds);
    const p = EN_PRODUCT;
    const l = EN_STOCK_LEVEL.as('tl');
    const sumOf = (column: Field<number>) =>
      sql<number>`(${select(sql`coalesce(sum(${column}), 0)`)
        .from(l)
        .where(l.PRODUCT_ID.eq(p.ID))})`;
    await this.execute(update(p).set(p.STOCK_TOTAL, sumOf(l.QUANTITY)).set(p.MINIMUM_TOTAL, sumOf(l.MINIMUM)).where(p.ID.in(productIds)));
  }

  /** The key of a level (`product.id` × `unit.id`): both required. */
  static keyOf(level: StockLevel | null | undefined, what: string): StockLevelKey {
    return {
      productId: SqlRepositoryBase.requireKey(level?.product?.id, what),
      unitId: SqlRepositoryBase.requireKey(level?.unit?.id, what),
    };
  }
}

/** The stock levels' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(
    readonly t: EnStockLevel,
    readonly ctx: QueryContext,
  ) {}

  apply(criteria: StockLevelCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    const { t } = this;
    return CriterionTranslator.and([
      CriterionTranslator.translate(t.PRODUCT_ID, criteria.productId()),
      CriterionTranslator.translate(t.UNIT_ID, criteria.unitId()),
      CriterionTranslator.translate(t.QUANTITY, criteria.quantity()),
      CriterionTranslator.translate(t.EXPIRES, criteria.expires()),
      CriterionTranslator.translate(sql<boolean>`(${t.QUANTITY} <= 0 OR ${t.QUANTITY} < ${t.MINIMUM})`, criteria.alert()),
      CriterionTranslator.anyOf(criteria.anyOf() as StockLevelCriteria[], (group) => this.apply(group)),
    ]);
  }
}
