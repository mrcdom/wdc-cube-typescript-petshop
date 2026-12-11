/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The purchase orders in memory, with their items (child table, in cascade).
 */
import { PurchaseOrder, PurchaseOrderCriteria, PurchaseOrderOrderBy, PurchaseOrderRepository, type PurchaseOrderItem } from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-framework-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { MemoryScope } from '../base/memory_scope';
import { SupplierRepositoryImpl } from '../supplier/supplier_repository_impl';
import type { StoredRow } from '../tables';
import { UnitRepositoryImpl } from '../unit/unit_repository_impl';
import { PurchaseOrderItemMapping } from './purchase_order_item_mapping';

type PurchaseOrderRow = StoredRow<'purchase_orders'>;
const changed = Repository.changed;

/** The items as values (what `update` compares to decide whether to rewrite them). */
const itemsOf = (o: PurchaseOrder) => o.items?.map((i) => [i.product?.id, i.quantity, i.cost]);
const itemRow = (item: PurchaseOrderItem) => ({ productId: item.product?.id ?? null, quantity: item.quantity ?? null, cost: item.cost ?? null });

export class PurchaseOrderRepositoryImpl extends MemoryRepositoryBase<PurchaseOrder, PurchaseOrderCriteria, number> implements PurchaseOrderRepository {
  static readonly QUERY: MemoryQuery<PurchaseOrder, PurchaseOrderRow> = new MemoryQueryBuilder<PurchaseOrder, PurchaseOrderRow>()
    .setBeanFactory(() => new PurchaseOrder())
    .setTable(MemoryScope.source((db) => db.tables.purchase_orders))
    .setOrdering((criteria) => PurchaseOrderRepositoryImpl.orderingOf(criteria))
    .setProjectionCheck((projection) => PurchaseOrderRepositoryImpl.checkProjection(projection))
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (r) => r.id,
    )
    .addEnm(
      'status',
      (b) => b.status,
      (b, v) => (b.status = v),
      (r) => r.status,
      'draft',
    )
    .addStr(
      'createdAt',
      (b) => b.createdAt,
      (b, v) => (b.createdAt = v),
      (r) => r.createdAt,
    )
    .lazy((qb) => {
      qb.addBeanField(
        'supplier',
        (b) => b.supplier,
        (b, v) => (b.supplier = v),
        SupplierRepositoryImpl.QUERY,
        { parent: (r) => r.supplierId, child: (r) => r.id },
        (key) => key.addI64('id', (r) => r.supplierId),
      );
      qb.addBeanField(
        'unit',
        (b) => b.unit,
        (b, v) => (b.unit = v),
        UnitRepositoryImpl.QUERY,
        { parent: (r) => r.unitId, child: (r) => r.id },
        (key) => key.addI64('id', (r) => r.unitId),
      );
      qb.addBeanListField(
        'items',
        (b) => b.items,
        (b, v) => (b.items = v),
        PurchaseOrderItemMapping.QUERY,
        { parent: (r) => r.id, child: (r) => r['orderId'] },
      );
    })
    .lazy((qb) => PurchaseOrderRepositoryImpl.applyConditions(qb))
    .build();

  /** What a query that starts from the orders must not be asked for (see the SQL repository). */
  static checkProjection(projection: PurchaseOrder): void {
    if ((projection.supplier?.orders?.length ?? 0) > 0) throw new InvalidRequestException("The supplier of an order does not bring the supplier's orders");
  }

  /** The requested ordering (`PurchaseOrderOrderBy`), with the key as tie-breaker; none: by key. */
  static orderingOf(criteria: unknown): SortKey<PurchaseOrderRow>[] {
    if (criteria instanceof PurchaseOrderCriteria && criteria.orderBy === PurchaseOrderOrderBy.MOST_RECENT_FIRST) {
      return [MemoryOrder.desc((r) => r.createdAt), MemoryOrder.asc((r) => r.id)];
    }
    if (criteria instanceof PurchaseOrderCriteria && criteria.orderBy) throw new InvalidRequestException(`purchase orders: unknown order: ${criteria.orderBy}`);
    return [MemoryOrder.asc((r) => r.id)];
  }

  // :: Conditions (the criteria's fields over the row; a collection of orders filters with these too)

  static applyConditions(qb: MemoryQueryBuilder<PurchaseOrder, PurchaseOrderRow>): void {
    qb.addCriterion('orderId', (r) => r.id)
      .addCriterion('supplierId', (r) => r.supplierId)
      .addCriterion('unitId', (r) => r.unitId)
      .addCriterion('status', (r) => r.status)
      .addCriterion('createdAt', (r) => r.createdAt);
  }

  // :: PurchaseOrderRepository

  newProjection(): PurchaseOrder {
    return PurchaseOrderRepository.newProjection();
  }

  fetchById(id: number, projection?: PurchaseOrder | null): Promise<PurchaseOrder | null> {
    return PurchaseOrderRepository.fetchById(this, id, projection);
  }

  async count(criteria: PurchaseOrderCriteria): Promise<number> {
    return this.inScope(() => PurchaseOrderRepositoryImpl.QUERY.count(criteria));
  }

  async fetch(criteria: PurchaseOrderCriteria, offset = 0, limit = 0): Promise<PurchaseOrder[]> {
    const projection = MemoryRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return this.inScope(() => PurchaseOrderRepositoryImpl.QUERY.fetch(criteria, projection, offset, limit));
  }

  async insert(order: PurchaseOrder): Promise<boolean> {
    const table = this.db.tables.purchase_orders;
    order.id ??= table.nextId();
    table.insert({
      id: order.id,
      supplierId: order.supplier?.id ?? (null as unknown as number),
      unitId: order.unit?.id ?? (null as unknown as number),
      status: order.status ?? 'draft',
      createdAt: order.createdAt ?? '',
    });
    this.insertChildren(this.db.child('purchase_order_items'), 'orderId', order.id, order.items, itemRow);
    return true;
  }

  async update(newBean: PurchaseOrder, oldBean?: PurchaseOrder | null, projection?: PurchaseOrder | null): Promise<boolean> {
    const id = MemoryRepositoryBase.requireKey(newBean?.id, 'update of PurchaseOrder');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    if (!this.db.tables.purchase_orders.has(id)) return false;
    const changes: Partial<PurchaseOrderRow> = {};
    if (changed(newBean, oldBean, projection, (o) => o.supplier?.id)) changes.supplierId = newBean.supplier?.id as number;
    if (changed(newBean, oldBean, projection, (o) => o.unit?.id)) changes.unitId = newBean.unit?.id as number;
    if (changed(newBean, oldBean, projection, (o) => o.status)) changes.status = newBean.status ?? 'draft';
    if (changed(newBean, oldBean, projection, (o) => o.createdAt)) changes.createdAt = newBean.createdAt ?? '';
    let updated = Object.keys(changes).length > 0 && this.db.tables.purchase_orders.patch(id, changes);
    // the items: rewritten when projected and changed
    if (changed(newBean, oldBean, projection, itemsOf)) {
      this.replaceChildren(this.db.child('purchase_order_items'), 'orderId', id, newBean.items, itemRow);
      updated = true;
    }
    return updated;
  }

  async delete(criteria: PurchaseOrderCriteria): Promise<number> {
    // orders go by any of their fields, but not by none: empty criteria would delete every order
    if (!MemoryRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of PurchaseOrder without any criterion');
    const ids = this.inScope(() => PurchaseOrderRepositoryImpl.QUERY.rows(criteria).map((r) => r.id));
    this.deleteChildren(this.db.child('purchase_order_items'), 'orderId', ids);
    for (const id of ids) this.db.tables.purchase_orders.delete(id);
    return ids.length;
  }
}
