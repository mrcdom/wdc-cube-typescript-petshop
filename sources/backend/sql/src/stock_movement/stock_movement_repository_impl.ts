/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The stock movements over SQL: the product is not a foreign key (it may be deleted); no owned child table.
 */
import { StockMovement, StockMovementCriteria, StockMovementOrderBy, StockMovementRepository } from 'petshop-backend-domain';
import { InvalidRequestException, Repository, RowCap } from 'wdc-framework-domain';
import {
  CriterionTranslator,
  deleteFrom,
  insertInto,
  JsonQueryBuilder,
  nextval,
  noCondition,
  update,
  type Condition,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type SortField,
} from 'wdc-framework-sql';
import { SqlRepositoryBase } from '../base/sql_repository_base';
import { ProductRepositoryImpl } from '../product/product_repository_impl';
import { UnitRepositoryImpl } from '../unit/unit_repository_impl';
import { UserRepositoryImpl } from '../user/user_repository_impl';
import { EN_STOCK_MOVEMENT, SQ_STOCK_MOVEMENT, type EnStockMovement } from './en_stock_movement';

const changed = Repository.changed;
const { isoMinute } = SqlRepositoryBase;

type Kind = NonNullable<StockMovement['kind']>;

export class StockMovementRepositoryImpl extends SqlRepositoryBase<StockMovement, StockMovementCriteria, number> implements StockMovementRepository {
  static readonly QUERY: JsonQuery<StockMovement, EnStockMovement> = new JsonQueryBuilder<StockMovement, EnStockMovement>()
    .setAlias('sm')
    .setBeanFactory(() => new StockMovement())
    .setTableFactory((alias) => EN_STOCK_MOVEMENT.as(alias))
    .setOrdering((t, criteria) => StockMovementRepositoryImpl.orderingOf(t, criteria))
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (t) => t.ID,
    )
    .addStr(
      'kind',
      (b) => b.kind,
      (b, v) => (b.kind = v as Kind),
      (t) => t.KIND,
    )
    .addI32(
      'quantity',
      (b) => b.quantity,
      (b, v) => (b.quantity = v),
      (t) => t.QUANTITY,
    )
    .addStr(
      'at',
      (b) => b.at,
      (b, v) => (b.at = v),
      (t) => isoMinute(t.AT),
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
      qb.addBeanField(
        'user',
        (b) => b.user,
        (b, v) => (b.user = v),
        UserRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().USER_ID), UserRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.USER_ID),
      );
    })
    .build();

  /** `MOST_RECENT_FIRST`: by date and time, most recent first; none: by key. Ties by key. */
  static orderingOf(t: EnStockMovement, criteria: unknown): SortField[] {
    if (criteria instanceof StockMovementCriteria && criteria.orderBy === StockMovementOrderBy.MOST_RECENT_FIRST) return [t.AT.desc(), t.ID.asc()];
    if (criteria instanceof StockMovementCriteria && criteria.orderBy) throw new InvalidRequestException(`stock movements: unknown order: ${criteria.orderBy}`);
    return [t.ID.asc()];
  }

  // :: Conditions (also for the mappings that filter a collection of movements)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnStockMovement>): Condition {
    return cq.criteria instanceof StockMovementCriteria ? StockMovementRepositoryImpl.conditions(cq.getChildTable(), cq.criteria) : noCondition();
  }

  static conditions(t: EnStockMovement, criteria: StockMovementCriteria | null | undefined): Condition {
    return new ApplyConditions(t).apply(criteria);
  }

  // :: StockMovementRepository

  newProjection(): StockMovement {
    return StockMovementRepository.newProjection();
  }

  fetchById(id: number, projection?: StockMovement | null): Promise<StockMovement | null> {
    return StockMovementRepository.fetchById(this, id, projection);
  }

  count(criteria: StockMovementCriteria): Promise<number> {
    return this.countWhere(EN_STOCK_MOVEMENT, (t) => StockMovementRepositoryImpl.conditions(t, criteria));
  }

  async fetch(criteria: StockMovementCriteria, offset = 0, limit = 0): Promise<StockMovement[]> {
    const queryLimit = RowCap.queryLimit(offset, limit);
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    const rows = await this.fetchBeans(StockMovementRepositoryImpl.QUERY, projection, (t, q) =>
      this.slice(
        t,
        q,
        (x) => x.ID,
        (x) => StockMovementRepositoryImpl.conditions(x, criteria),
        (x) => StockMovementRepositoryImpl.orderingOf(x, criteria),
        offset,
        queryLimit,
      ),
    );
    return RowCap.fetched(limit, rows);
  }

  async insert(movement: StockMovement): Promise<boolean> {
    movement.id ??= await nextval(this.executor, SQ_STOCK_MOVEMENT);
    const step = insertInto(EN_STOCK_MOVEMENT).set(EN_STOCK_MOVEMENT.ID, movement.id);
    if (movement.product?.id != null) step.set(EN_STOCK_MOVEMENT.PRODUCT_ID, movement.product.id);
    if (movement.unit?.id != null) step.set(EN_STOCK_MOVEMENT.UNIT_ID, movement.unit.id);
    if (movement.kind != null) step.set(EN_STOCK_MOVEMENT.KIND, movement.kind);
    if (movement.quantity != null) step.set(EN_STOCK_MOVEMENT.QUANTITY, movement.quantity);
    if (movement.at != null) step.set(EN_STOCK_MOVEMENT.AT, movement.at);
    if (movement.user?.id != null) step.set(EN_STOCK_MOVEMENT.USER_ID, movement.user.id);
    return (await this.execute(() => step)) > 0;
  }

  async update(newBean: StockMovement, oldBean?: StockMovement | null, projection?: StockMovement | null): Promise<boolean> {
    const id = SqlRepositoryBase.requireKey(newBean?.id, 'update of StockMovement');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    const step = update(EN_STOCK_MOVEMENT).set(EN_STOCK_MOVEMENT.ID, id);
    let hasChanges = false;
    if (changed(newBean, oldBean, projection, (m) => m.product?.id)) {
      step.set(EN_STOCK_MOVEMENT.PRODUCT_ID, newBean.product?.id ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (m) => m.unit?.id)) {
      step.set(EN_STOCK_MOVEMENT.UNIT_ID, newBean.unit?.id ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (m) => m.kind)) {
      step.set(EN_STOCK_MOVEMENT.KIND, newBean.kind ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (m) => m.quantity)) {
      step.set(EN_STOCK_MOVEMENT.QUANTITY, newBean.quantity ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (m) => m.at)) {
      step.set(EN_STOCK_MOVEMENT.AT, newBean.at ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (m) => m.user?.id)) {
      step.set(EN_STOCK_MOVEMENT.USER_ID, newBean.user?.id ?? null);
      hasChanges = true;
    }
    if (!hasChanges) return false;
    return (await this.execute(() => step.where(EN_STOCK_MOVEMENT.ID.eq(id)))) > 0;
  }

  async delete(criteria: StockMovementCriteria): Promise<number> {
    if (!SqlRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of StockMovement without any criterion');
    return this.execute(() => deleteFrom(EN_STOCK_MOVEMENT).where(StockMovementRepositoryImpl.conditions(EN_STOCK_MOVEMENT, criteria)));
  }
}

/** The stock movements' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(readonly t: EnStockMovement) {}

  apply(criteria: StockMovementCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    return CriterionTranslator.and([
      CriterionTranslator.translate(this.t.ID, criteria.movementId()),
      CriterionTranslator.translate(this.t.PRODUCT_ID, criteria.productId()),
      CriterionTranslator.translate(this.t.UNIT_ID, criteria.unitId()),
      CriterionTranslator.translate(this.t.KIND, criteria.kind()),
      CriterionTranslator.translate(this.t.AT, criteria.at()),
      CriterionTranslator.anyOf(criteria.anyOf() as StockMovementCriteria[], (group) => this.apply(group)),
    ]);
  }
}
