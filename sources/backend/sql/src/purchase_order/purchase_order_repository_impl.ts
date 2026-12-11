/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The purchase orders over SQL, with their items (child table, in cascade).
 */
import { PurchaseOrder, PurchaseOrderCriteria, PurchaseOrderOrderBy, PurchaseOrderRepository, type PurchaseOrderItem } from 'petshop-backend-domain';
import { InvalidRequestException, Repository, RowCap } from 'wdc-framework-domain';
import {
  CriterionTranslator,
  deleteFrom,
  insertInto,
  JsonQueryBuilder,
  nextval,
  noCondition,
  select,
  update,
  type Condition,
  type Insert,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type SortField,
} from 'wdc-framework-sql';
import { SqlRepositoryBase } from '../base/sql_repository_base';
import { SupplierRepositoryImpl } from '../supplier/supplier_repository_impl';
import { UnitRepositoryImpl } from '../unit/unit_repository_impl';
import { EN_PURCHASE_ORDER, SQ_PURCHASE_ORDER, type EnPurchaseOrder } from './en_purchase_order';
import { EN_PURCHASE_ORDER_ITEM, type EnPurchaseOrderItem } from './en_purchase_order_item';
import { PurchaseOrderItemMapping } from './purchase_order_item_mapping';

const changed = Repository.changed;
const { isoMinute } = SqlRepositoryBase;

/** The items as values (what `update` compares to decide whether to rewrite them). */
const itemsOf = (o: PurchaseOrder) => o.items?.map((i) => [i.product?.id, i.quantity, i.cost]);

export class PurchaseOrderRepositoryImpl extends SqlRepositoryBase<PurchaseOrder, PurchaseOrderCriteria, number> implements PurchaseOrderRepository {
  static readonly QUERY: JsonQuery<PurchaseOrder, EnPurchaseOrder> = new JsonQueryBuilder<PurchaseOrder, EnPurchaseOrder>()
    .setAlias('po')
    .setBeanFactory(() => new PurchaseOrder())
    .setTableFactory((alias) => EN_PURCHASE_ORDER.as(alias))
    .setOrdering((t, criteria) => PurchaseOrderRepositoryImpl.orderingOf(t, criteria))
    .setProjectionCheck((projection) => PurchaseOrderRepositoryImpl.checkProjection(projection))
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (t) => t.ID,
    )
    .addEnm(
      'status',
      (b) => b.status,
      (b, v) => (b.status = v),
      'draft',
      (text) => (text === 'draft' || text === 'sent' || text === 'received' ? text : null),
      (t) => t.STATUS,
    )
    .addStr(
      'createdAt',
      (b) => b.createdAt,
      (b, v) => (b.createdAt = v),
      (t) => isoMinute(t.CREATED_AT),
    )
    .lazy((qb) => {
      qb.addBeanField(
        'supplier',
        (b) => b.supplier,
        (b, v) => (b.supplier = v),
        SupplierRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().SUPPLIER_ID), SupplierRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.SUPPLIER_ID),
      );
      qb.addBeanField(
        'unit',
        (b) => b.unit,
        (b, v) => (b.unit = v),
        UnitRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().UNIT_ID), UnitRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.UNIT_ID),
      );
      qb.addBeanListField(
        'items',
        (b) => b.items,
        (b, v) => (b.items = v),
        PurchaseOrderItemMapping.QUERY,
        (cq) => cq.where(cq.getChildTable().ORDER_ID.eq(cq.getSuperTable().ID)),
      );
    })
    .build();

  /** What a query that starts from the orders must not be asked for: the order's supplier with its orders again. */
  static checkProjection(projection: PurchaseOrder): void {
    if ((projection.supplier?.orders?.length ?? 0) > 0) throw new InvalidRequestException("The supplier of an order does not bring the supplier's orders");
  }

  /** The requested ordering (`PurchaseOrderOrderBy`), with the key as tie-breaker; none: by key. */
  static orderingOf(t: EnPurchaseOrder, criteria: unknown): SortField[] {
    if (criteria instanceof PurchaseOrderCriteria && criteria.orderBy === PurchaseOrderOrderBy.MOST_RECENT_FIRST) return [t.CREATED_AT.desc(), t.ID.asc()];
    if (criteria instanceof PurchaseOrderCriteria && criteria.orderBy) throw new InvalidRequestException(`purchase orders: unknown order: ${criteria.orderBy}`);
    return [t.ID.asc()];
  }

  // :: Conditions (also for the mappings that filter a collection of orders: a supplier's)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnPurchaseOrder>): Condition {
    return cq.criteria instanceof PurchaseOrderCriteria ? PurchaseOrderRepositoryImpl.conditions(cq.getChildTable(), cq.criteria) : noCondition();
  }

  static conditions(t: EnPurchaseOrder, criteria: PurchaseOrderCriteria | null | undefined): Condition {
    return new ApplyConditions(t).apply(criteria);
  }

  // :: PurchaseOrderRepository

  newProjection(): PurchaseOrder {
    return PurchaseOrderRepository.newProjection();
  }

  fetchById(id: number, projection?: PurchaseOrder | null): Promise<PurchaseOrder | null> {
    return PurchaseOrderRepository.fetchById(this, id, projection);
  }

  count(criteria: PurchaseOrderCriteria): Promise<number> {
    return this.countWhere(EN_PURCHASE_ORDER, (t) => PurchaseOrderRepositoryImpl.conditions(t, criteria));
  }

  async fetch(criteria: PurchaseOrderCriteria, offset = 0, limit = 0): Promise<PurchaseOrder[]> {
    const queryLimit = RowCap.queryLimit(offset, limit);
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    const rows = await this.fetchBeans(PurchaseOrderRepositoryImpl.QUERY, projection, (t, q) =>
      this.slice(
        t,
        q,
        (x) => x.ID,
        (x) => PurchaseOrderRepositoryImpl.conditions(x, criteria),
        (x) => PurchaseOrderRepositoryImpl.orderingOf(x, criteria),
        offset,
        queryLimit,
      ),
    );
    return RowCap.fetched(limit, rows);
  }

  async insert(order: PurchaseOrder): Promise<boolean> {
    order.id ??= await nextval(this.executor, SQ_PURCHASE_ORDER);
    const step = insertInto(EN_PURCHASE_ORDER).set(EN_PURCHASE_ORDER.ID, order.id);
    if (order.supplier?.id != null) step.set(EN_PURCHASE_ORDER.SUPPLIER_ID, order.supplier.id);
    if (order.unit?.id != null) step.set(EN_PURCHASE_ORDER.UNIT_ID, order.unit.id);
    if (order.status != null) step.set(EN_PURCHASE_ORDER.STATUS, order.status);
    if (order.createdAt != null) step.set(EN_PURCHASE_ORDER.CREATED_AT, order.createdAt);
    const inserted = (await this.execute(() => step)) > 0;
    if (inserted) await this.insertChildren(EN_PURCHASE_ORDER_ITEM, (t) => t.ORDER_ID, order.id, order.items, setItem);
    return inserted;
  }

  async update(newBean: PurchaseOrder, oldBean?: PurchaseOrder | null, projection?: PurchaseOrder | null): Promise<boolean> {
    const id = SqlRepositoryBase.requireKey(newBean?.id, 'update of PurchaseOrder');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    const step = update(EN_PURCHASE_ORDER).set(EN_PURCHASE_ORDER.ID, id);
    let hasChanges = false;
    if (changed(newBean, oldBean, projection, (o) => o.supplier?.id)) {
      step.set(EN_PURCHASE_ORDER.SUPPLIER_ID, newBean.supplier?.id ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (o) => o.unit?.id)) {
      step.set(EN_PURCHASE_ORDER.UNIT_ID, newBean.unit?.id ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (o) => o.status)) {
      step.set(EN_PURCHASE_ORDER.STATUS, newBean.status ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (o) => o.createdAt)) {
      step.set(EN_PURCHASE_ORDER.CREATED_AT, newBean.createdAt ?? null);
      hasChanges = true;
    }
    let updated = hasChanges && (await this.execute(() => step.where(EN_PURCHASE_ORDER.ID.eq(id)))) > 0;
    // the items: rewritten when projected and changed
    if (changed(newBean, oldBean, projection, itemsOf)) {
      await this.replaceChildren(EN_PURCHASE_ORDER_ITEM, (t) => t.ORDER_ID, id, newBean.items, setItem);
      updated = true;
    }
    return updated;
  }

  async delete(criteria: PurchaseOrderCriteria): Promise<number> {
    // orders go by any of their fields, but not by none: empty criteria would delete every order
    if (!SqlRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of PurchaseOrder without any criterion');
    const where = () => PurchaseOrderRepositoryImpl.conditions(EN_PURCHASE_ORDER, criteria);
    await this.deleteChildrenWhere(
      EN_PURCHASE_ORDER_ITEM,
      (t) => t.ORDER_ID,
      () => select(EN_PURCHASE_ORDER.ID).from(EN_PURCHASE_ORDER).where(where()),
    );
    return this.execute(() => deleteFrom(EN_PURCHASE_ORDER).where(where()));
  }
}

/** An item's columns. */
function setItem(step: Insert, t: EnPurchaseOrderItem, item: PurchaseOrderItem): void {
  step
    .set(t.PRODUCT_ID, item.product?.id ?? null)
    .set(t.QUANTITY, item.quantity ?? null)
    .set(t.COST, item.cost ?? null);
}

/** The orders' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(readonly t: EnPurchaseOrder) {}

  apply(criteria: PurchaseOrderCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    const t = this.t;
    return CriterionTranslator.and([
      CriterionTranslator.translate(t.ID, criteria.orderId()),
      CriterionTranslator.translate(t.SUPPLIER_ID, criteria.supplierId()),
      CriterionTranslator.translate(t.UNIT_ID, criteria.unitId()),
      CriterionTranslator.translate(t.STATUS, criteria.status()),
      CriterionTranslator.translate(t.CREATED_AT, criteria.createdAt()),
      CriterionTranslator.anyOf(criteria.anyOf() as PurchaseOrderCriteria[], (group) => this.apply(group)),
    ]);
  }
}
