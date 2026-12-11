/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The read mapping of the stock levels: what the converted subjects project of a level (a product's stock in each
 * unit). The stock subject (phase 2) turns it into `StockLevelRepositoryImpl`; until then, the levels are written by
 * the generic repository (`SqlRepository`).
 */
import { StockLevel, StockLevelCriteria } from 'petshop-backend-domain';
import {
  CriterionTranslator,
  JsonQueryBuilder,
  noCondition,
  type Condition,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type SortField,
} from 'wdc-framework-sql';
import { SqlRepositoryBase } from '../base/sql_repository_base';
import { ProductRepositoryImpl } from '../product/product_repository_impl';
import { UnitRepositoryImpl } from '../unit/unit_repository_impl';
import { EN_STOCK_LEVEL, type EnStockLevel } from './en_stock_level';

export class StockLevelMapping {
  static readonly QUERY: JsonQuery<StockLevel, EnStockLevel> = new JsonQueryBuilder<StockLevel, EnStockLevel>()
    .setAlias('sl')
    .setBeanFactory(() => new StockLevel())
    .setTableFactory((alias) => EN_STOCK_LEVEL.as(alias))
    .setOrdering((t) => StockLevelMapping.orderingOf(t))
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
      (t) => SqlRepositoryBase.isoDate(t.EXPIRES),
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

  /** By key (product, unit). */
  static orderingOf(t: EnStockLevel): SortField[] {
    return [t.PRODUCT_ID.asc(), t.UNIT_ID.asc()];
  }

  // :: Conditions

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnStockLevel>): Condition {
    return cq.criteria instanceof StockLevelCriteria ? StockLevelMapping.conditions(cq.getChildTable(), cq.criteria) : noCondition();
  }

  static conditions(t: EnStockLevel, criteria: StockLevelCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    return CriterionTranslator.and([
      CriterionTranslator.translate(t.PRODUCT_ID, criteria.productId()),
      CriterionTranslator.translate(t.UNIT_ID, criteria.unitId()),
      CriterionTranslator.translate(t.QUANTITY, criteria.quantity()),
      CriterionTranslator.anyOf(criteria.anyOf() as StockLevelCriteria[], (group) => StockLevelMapping.conditions(t, group)),
    ]);
  }
}
