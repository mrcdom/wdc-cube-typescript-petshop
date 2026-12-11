/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The stock movements in memory: the product is not a foreign key (it may be deleted); no owned child table.
 */
import { StockMovement, StockMovementCriteria, StockMovementOrderBy, StockMovementRepository } from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-framework-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { MemoryScope } from '../base/memory_scope';
import { ProductRepositoryImpl } from '../product/product_repository_impl';
import type { StoredRow } from '../tables';
import { UnitRepositoryImpl } from '../unit/unit_repository_impl';
import { UserRepositoryImpl } from '../user/user_repository_impl';

type MovementRow = StoredRow<'stock_movements'>;
type Kind = NonNullable<StockMovement['kind']>;
const changed = Repository.changed;

export class StockMovementRepositoryImpl extends MemoryRepositoryBase<StockMovement, StockMovementCriteria, number> implements StockMovementRepository {
  static readonly QUERY: MemoryQuery<StockMovement, MovementRow> = new MemoryQueryBuilder<StockMovement, MovementRow>()
    .setBeanFactory(() => new StockMovement())
    .setTable(MemoryScope.source((db) => db.tables.stock_movements))
    .setOrdering((criteria) => StockMovementRepositoryImpl.orderingOf(criteria))
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (r) => r.id,
    )
    .addStr(
      'kind',
      (b) => b.kind,
      (b, v) => (b.kind = v as Kind),
      (r) => r.kind,
    )
    .addI32(
      'quantity',
      (b) => b.quantity,
      (b, v) => (b.quantity = v),
      (r) => r.quantity,
    )
    .addStr(
      'at',
      (b) => b.at,
      (b, v) => (b.at = v),
      (r) => r.at,
    )
    .lazy((qb) => {
      qb.addBeanField(
        'product',
        (b) => b.product,
        (b, v) => (b.product = v),
        ProductRepositoryImpl.QUERY,
        { parent: (r) => r.productId, child: (r) => r.id },
        (key) => key.addI64('id', (r) => r.productId),
      );
      qb.addBeanField(
        'unit',
        (b) => b.unit,
        (b, v) => (b.unit = v),
        UnitRepositoryImpl.QUERY,
        { parent: (r) => r.unitId, child: (r) => r.id },
        (key) => key.addI64('id', (r) => r.unitId),
      );
      qb.addBeanField(
        'user',
        (b) => b.user,
        (b, v) => (b.user = v),
        UserRepositoryImpl.QUERY,
        { parent: (r) => r.userId, child: (r) => r.id },
        (key) => key.addI64('id', (r) => r.userId),
      );
    })
    .lazy((qb) => StockMovementRepositoryImpl.applyConditions(qb))
    .build();

  /** `MOST_RECENT_FIRST`: by date and time, most recent first; none: by key. Ties by key. */
  static orderingOf(criteria: unknown): SortKey<MovementRow>[] {
    if (criteria instanceof StockMovementCriteria && criteria.orderBy === StockMovementOrderBy.MOST_RECENT_FIRST) {
      return [MemoryOrder.desc((r) => r.at), MemoryOrder.asc((r) => r.id)];
    }
    if (criteria instanceof StockMovementCriteria && criteria.orderBy) throw new InvalidRequestException(`stock movements: unknown order: ${criteria.orderBy}`);
    return [MemoryOrder.asc((r) => r.id)];
  }

  // :: Conditions

  static applyConditions(qb: MemoryQueryBuilder<StockMovement, MovementRow>): void {
    qb.addCriterion('movementId', (r) => r.id)
      .addCriterion('productId', (r) => r.productId)
      .addCriterion('unitId', (r) => r.unitId)
      .addCriterion('kind', (r) => r.kind)
      .addCriterion('at', (r) => r.at);
  }

  // :: StockMovementRepository

  newProjection(): StockMovement {
    return StockMovementRepository.newProjection();
  }

  fetchById(id: number, projection?: StockMovement | null): Promise<StockMovement | null> {
    return StockMovementRepository.fetchById(this, id, projection);
  }

  async count(criteria: StockMovementCriteria): Promise<number> {
    return this.inScope(() => StockMovementRepositoryImpl.QUERY.count(criteria));
  }

  async fetch(criteria: StockMovementCriteria, offset = 0, limit = 0): Promise<StockMovement[]> {
    const projection = MemoryRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return this.inScope(() => StockMovementRepositoryImpl.QUERY.fetch(criteria, projection, offset, limit));
  }

  async insert(movement: StockMovement): Promise<boolean> {
    const table = this.db.tables.stock_movements;
    movement.id ??= table.nextId();
    table.insert({
      id: movement.id,
      productId: movement.product?.id ?? null,
      unitId: movement.unit?.id ?? null,
      kind: movement.kind ?? null,
      quantity: movement.quantity ?? null,
      at: movement.at ?? null,
      userId: movement.user?.id ?? null,
    } as unknown as MovementRow);
    return true;
  }

  async update(newBean: StockMovement, oldBean?: StockMovement | null, projection?: StockMovement | null): Promise<boolean> {
    const id = MemoryRepositoryBase.requireKey(newBean?.id, 'update of StockMovement');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    const changes: Record<string, unknown> = {};
    if (changed(newBean, oldBean, projection, (m) => m.product?.id)) changes['productId'] = newBean.product?.id ?? null;
    if (changed(newBean, oldBean, projection, (m) => m.unit?.id)) changes['unitId'] = newBean.unit?.id ?? null;
    if (changed(newBean, oldBean, projection, (m) => m.kind)) changes['kind'] = newBean.kind ?? null;
    if (changed(newBean, oldBean, projection, (m) => m.quantity)) changes['quantity'] = newBean.quantity ?? null;
    if (changed(newBean, oldBean, projection, (m) => m.at)) changes['at'] = newBean.at ?? null;
    if (changed(newBean, oldBean, projection, (m) => m.user?.id)) changes['userId'] = newBean.user?.id ?? null;
    if (Object.keys(changes).length === 0) return false;
    return this.db.tables.stock_movements.patch(id, changes as Partial<MovementRow>);
  }

  async delete(criteria: StockMovementCriteria): Promise<number> {
    if (!MemoryRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of StockMovement without any criterion');
    const rows = this.inScope(() => StockMovementRepositoryImpl.QUERY.rows(criteria));
    for (const row of rows) this.db.tables.stock_movements.delete(row.id);
    return rows.length;
  }
}
