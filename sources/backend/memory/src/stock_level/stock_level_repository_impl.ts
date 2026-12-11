/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The stock levels in memory: key product × unit (the table stores by `stockKey(productId, unitId)`); no owned child
 * table.
 */
import {
  stockKey,
  StockLevel,
  StockLevelCriteria,
  StockLevelRepository,
  type StockLevelKey,
  type StockTotals,
  type VersionStamp,
} from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-framework-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { MemoryScope } from '../base/memory_scope';
import { ProductRepositoryImpl } from '../product/product_repository_impl';
import type { StoredRow } from '../tables';
import { UnitRepositoryImpl } from '../unit/unit_repository_impl';

type LevelRow = StoredRow<'stock_levels'>;
const changed = Repository.changed;

export class StockLevelRepositoryImpl extends MemoryRepositoryBase<StockLevel, StockLevelCriteria, StockLevelKey> implements StockLevelRepository {
  static readonly QUERY: MemoryQuery<StockLevel, LevelRow> = new MemoryQueryBuilder<StockLevel, LevelRow>()
    .setBeanFactory(() => new StockLevel())
    .setTable(MemoryScope.source((db) => db.tables.stock_levels))
    .setOrdering((criteria) => StockLevelRepositoryImpl.orderingOf(criteria))
    .setProjectionCheck((projection) => StockLevelRepositoryImpl.checkProjection(projection))
    .addI32(
      'quantity',
      (b) => b.quantity,
      (b, v) => (b.quantity = v),
      (r) => r.quantity,
    )
    .addI32(
      'minimum',
      (b) => b.minimum,
      (b, v) => (b.minimum = v),
      (r) => r.minimum,
    )
    .addStr(
      'batch',
      (b) => b.batch,
      (b, v) => (b.batch = v),
      (r) => r.batch,
    )
    .addStr(
      'expires',
      (b) => b.expires,
      (b, v) => (b.expires = v),
      (r) => r.expires as string,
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
    })
    .lazy((qb) => StockLevelRepositoryImpl.applyConditions(qb))
    .build();

  /** A level's product does not bring the product's levels again. */
  static checkProjection(projection: StockLevel): void {
    if ((projection.product?.stockLevels?.length ?? 0) > 0)
      throw new InvalidRequestException("The product of a stock level does not bring the product's levels again");
  }

  /** No ordering provisioned: by key (product, then unit). */
  static orderingOf(_criteria: unknown): SortKey<LevelRow>[] {
    return [MemoryOrder.asc((r) => r.productId), MemoryOrder.asc((r) => r.unitId)];
  }

  // :: Conditions (the criteria's fields over the row; a collection of levels filters with these too)

  static applyConditions(qb: MemoryQueryBuilder<StockLevel, LevelRow>): void {
    qb.addCriterion('productId', (r) => r.productId)
      .addCriterion('unitId', (r) => r.unitId)
      .addCriterion('quantity', (r) => r.quantity)
      .addCriterion('expires', (r) => r.expires)
      .addCriterion('alert', (r) => r.quantity <= 0 || r.quantity < r.minimum)
      // the product's category: the products are another table
      .addCriterion('categoryId', (r) => MemoryScope.current().db.tables.products.get(r.productId)?.categoryId);
  }

  // :: StockLevelRepository

  newProjection(): StockLevel {
    return StockLevelRepository.newProjection();
  }

  fetchById(id: StockLevelKey, projection?: StockLevel | null): Promise<StockLevel | null> {
    return StockLevelRepository.fetchById(this, id, projection);
  }

  async count(criteria: StockLevelCriteria): Promise<number> {
    return this.inScope(() => StockLevelRepositoryImpl.QUERY.count(criteria));
  }

  async fetch(criteria: StockLevelCriteria, offset = 0, limit = 0): Promise<StockLevel[]> {
    const projection = criteria?.projection ?? this.newProjection();
    return this.inScope(() => StockLevelRepositoryImpl.QUERY.fetch(criteria, projection, offset, limit));
  }

  async totalsByProduct(criteria: StockLevelCriteria): Promise<StockTotals[]> {
    const totals = new Map<number, StockTotals>();
    for (const row of this.inScope(() => StockLevelRepositoryImpl.QUERY.rows(criteria))) {
      let sum = totals.get(row.productId);
      if (!sum) totals.set(row.productId, (sum = { productId: row.productId, quantity: 0, minimum: 0, positive: 0 }));
      sum.quantity += row.quantity;
      sum.minimum += row.minimum;
      sum.positive += Math.max(0, row.quantity);
    }
    return [...totals.values()].sort((a, b) => a.productId - b.productId);
  }

  async insert(level: StockLevel): Promise<boolean> {
    const key = StockLevelRepositoryImpl.keyOf(level, 'insert of StockLevel');
    this.db.tables.stock_levels.insert({
      productId: key.productId,
      unitId: key.unitId,
      quantity: level.quantity ?? 0,
      minimum: level.minimum ?? 0,
      batch: level.batch ?? '',
      expires: level.expires ?? null,
    });
    return true;
  }

  async update(newBean: StockLevel, oldBean?: StockLevel | null, projection?: StockLevel | null): Promise<boolean> {
    const key = StockLevelRepositoryImpl.keyOf(newBean, 'update of StockLevel');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    const changes: Partial<LevelRow> = {};
    if (changed(newBean, oldBean, projection, (l) => l.quantity)) changes.quantity = newBean.quantity ?? 0;
    if (changed(newBean, oldBean, projection, (l) => l.minimum)) changes.minimum = newBean.minimum ?? 0;
    if (changed(newBean, oldBean, projection, (l) => l.batch)) changes.batch = newBean.batch ?? '';
    if (changed(newBean, oldBean, projection, (l) => l.expires)) changes.expires = newBean.expires ?? null;
    if (Object.keys(changes).length === 0) return false;
    return this.db.tables.stock_levels.patch(stockKey(key.productId, key.unitId), changes);
  }

  async delete(criteria: StockLevelCriteria): Promise<number> {
    if (!MemoryRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of StockLevel without any criterion');
    const rows = this.inScope(() => StockLevelRepositoryImpl.QUERY.rows(criteria));
    for (const row of rows) this.db.tables.stock_levels.delete(stockKey(row.productId, row.unitId));
    return rows.length;
  }

  /**
   * The table's version stamp (changes on every write): the computations cached over the stock (`memo`: the
   * products' listing, the dashboard's alerts) stay valid across requests while the stock does not change.
   */
  version(): VersionStamp {
    const table = this.db.tables.stock_levels;
    return { owner: table, version: table.version };
  }

  /** The key of a level (`product.id` × `unit.id`): both required. */
  static keyOf(level: StockLevel | null | undefined, what: string): StockLevelKey {
    return {
      productId: MemoryRepositoryBase.requireKey(level?.product?.id, what),
      unitId: MemoryRepositoryBase.requireKey(level?.unit?.id, what),
    };
  }
}
