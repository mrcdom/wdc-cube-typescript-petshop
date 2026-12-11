/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The read mapping of the stock levels in memory (see the SQL one): what the converted subjects project of a level (a
 * product's stock in each unit). The stock subject (phase 2) turns it into `StockLevelRepositoryImpl`; until then, the
 * levels are written by the generic repository (`MemoryRepository`).
 */
import { StockLevel } from 'petshop-backend-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryScope } from '../base/memory_scope';
import { ProductRepositoryImpl } from '../product/product_repository_impl';
import type { StoredRow } from '../tables';
import { UnitRepositoryImpl } from '../unit/unit_repository_impl';

type StockLevelRow = StoredRow<'stock_levels'>;

export class StockLevelMapping {
  static readonly QUERY: MemoryQuery<StockLevel, StockLevelRow> = new MemoryQueryBuilder<StockLevel, StockLevelRow>()
    .setBeanFactory(() => new StockLevel())
    .setTable(MemoryScope.source((db) => db.tables.stock_levels))
    .setOrdering(() => StockLevelMapping.orderingOf())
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
      (r) => r.expires,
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
    .lazy((qb) => StockLevelMapping.applyConditions(qb))
    .build();

  /** By key (product, unit). */
  static orderingOf(): SortKey<StockLevelRow>[] {
    return [MemoryOrder.asc((r) => r.productId), MemoryOrder.asc((r) => r.unitId)];
  }

  // :: Conditions

  static applyConditions(qb: MemoryQueryBuilder<StockLevel, StockLevelRow>): void {
    qb.addCriterion('productId', (r) => r.productId)
      .addCriterion('unitId', (r) => r.unitId)
      .addCriterion('quantity', (r) => r.quantity);
  }
}
