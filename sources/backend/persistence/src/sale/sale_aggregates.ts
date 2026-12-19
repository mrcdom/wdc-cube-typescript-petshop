/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The sales' aggregates (the reports and the dashboard), under the sales' criteria (`SaleConditions`): the totals by
 * day, unit and seller; by payment method; by product; by top category; and a top-N of products within each top
 * category. `SaleRepositoryImpl` answers them through here, in its request (`SqlReading`).
 */
import type { SaleCategoryProductTotals, SaleCategoryTotals, SaleCriteria, SaleDayTotals, SalePaymentTotals, SaleProductTotals } from 'petshop-backend-domain';
import { count, Measure, select, sql } from 'wdc-persistence-sql';
import type { SqlReading } from '../base/sql_reading';
import { isoDate } from '../base/sql_values';
import { EN_PRODUCT } from '../product/en_product';
import { EN_SALE } from './en_sale';
import { EN_SALE_ITEM } from './en_sale_item';
import { SaleConditions } from './sale_conditions';
import { SaleItemMapping } from './sale_item_mapping';
import { SalePaymentMapping } from './sale_payment_mapping';
import { rootOf } from './sale_sql';

/** The sales' aggregates, in a request. */
export class SaleAggregates {
  constructor(private readonly reading: SqlReading) {}

  /** Plain columns grouped by `Select.groupBy` (thousands of groups: `aggregate`'s JSON per group would cost more). */
  async totalsByDay(criteria: SaleCriteria): Promise<SaleDayTotals[]> {
    const t = EN_SALE.as('s');
    const day = isoDate(t.AT);
    const seller = sql`COALESCE(${t.SELLER_ID}, 0)`;
    const rows = await select(
      day.as('day'),
      t.UNIT_ID,
      seller.as('seller_id'),
      count().as('count'),
      sql`COALESCE(sum(${t.TOTAL}), 0)`.as('total'),
      sql`min(${t.ID})`.as('first_sale_id'),
    )
      .from(t)
      .where(new SaleConditions(t, this.reading.ctx).apply(criteria))
      .groupBy(day, t.UNIT_ID, seller)
      .orderBy(day.asc(), t.UNIT_ID.asc(), seller.asc())
      .fetch(this.reading.executor);
    return rows.map((row) => ({
      day: String(row['day']),
      unitId: Number(row['unit_id']),
      sellerId: Number(row['seller_id']),
      count: Number(row['count']),
      total: Number(row['total']),
      firstSaleId: Number(row['first_sale_id']),
    }));
  }

  async paymentTotals(criteria: SaleCriteria): Promise<SalePaymentTotals[]> {
    const s = EN_SALE.as('payment_sale');
    const rows = await SalePaymentMapping.QUERY.aggregate(
      {
        groupBy: { method: 'method' },
        measures: { amount: Measure.sum('amount') },
        where: (p, q, ctx) => q.join(s, p.SALE_ID.eq(s.ID)).where(new SaleConditions(s, ctx).apply(criteria)),
      },
      this.reading.options,
    );
    return rows.map((row) => ({ method: String(row.method) as SalePaymentTotals['method'], amount: Number(row.amount ?? 0) }));
  }

  /** Plain columns grouped by `Select.groupBy` (thousands of groups: `aggregate`'s JSON per group would cost more). */
  async productTotals(criteria: SaleCriteria): Promise<SaleProductTotals[]> {
    const t = EN_SALE.as('s');
    const i = EN_SALE_ITEM.as('i');
    const firstSale = sql`min(${t.ID})`;
    const firstPosition = sql`(array_agg(${i.POS} ORDER BY ${t.ID}, ${i.POS}))[1]`;
    const rows = await select(
      t.UNIT_ID,
      i.REF_ID,
      count().as('lines'),
      sql`COALESCE(sum(${i.QUANTITY}), 0)`.as('quantity'),
      sql`COALESCE(sum(${i.PRICE} * ${i.QUANTITY} - ${i.DISCOUNT}), 0)`.as('revenue'),
      firstSale.as('first_sale_id'),
      firstPosition.as('first_position'),
    )
      .from(i)
      .join(t, i.SALE_ID.eq(t.ID))
      .where(i.KIND.eq('product'), new SaleConditions(t, this.reading.ctx).apply(criteria))
      .groupBy(t.UNIT_ID, i.REF_ID)
      .orderBy(t.UNIT_ID.asc(), firstSale.asc(), firstPosition.asc())
      .fetch(this.reading.executor);
    return rows.map((row) => ({
      unitId: Number(row['unit_id']),
      productId: Number(row['ref_id']),
      lines: Number(row['lines']),
      quantity: Number(row['quantity']),
      revenue: Number(row['revenue']),
      firstSaleId: Number(row['first_sale_id']),
      firstPosition: Number(row['first_position']),
    }));
  }

  async categoryTotals(criteria: SaleCriteria, roots: ReadonlyMap<number, number>): Promise<SaleCategoryTotals[]> {
    const s = EN_SALE.as('category_sale');
    const p = EN_PRODUCT.as('category_product');
    const root = rootOf(p.CATEGORY_ID, roots);
    const rows = await SaleItemMapping.QUERY.aggregate(
      {
        groupBy: { categoryId: { over: () => root, kind: 'i64' } },
        measures: {
          lines: Measure.count(),
          quantity: Measure.sum('quantity'),
          revenue: Measure.sum((i) => sql`${i.PRICE} * ${i.QUANTITY} - ${i.DISCOUNT}`),
          customers: Measure.countDistinct(() => s.CUSTOMER_ID),
        },
        // the items of the products still there (an inner join)
        where: (i, q, ctx) => q.join(s, i.SALE_ID.eq(s.ID)).join(p, p.ID.eq(i.REF_ID)).where(i.KIND.eq('product'), new SaleConditions(s, ctx).apply(criteria)),
        orderBy: [{ by: 'revenue', desc: true }, { by: 'categoryId' }],
      },
      this.reading.options,
    );
    return rows
      .filter((row) => row.categoryId !== null)
      .map((row) => ({
        categoryId: Number(row.categoryId),
        lines: Number(row.lines),
        quantity: Number(row.quantity ?? 0),
        revenue: Number(row.revenue ?? 0),
        customers: Number(row.customers),
      }));
  }

  /** A top-N within each top category: the aggregate's `per` (`row_number() OVER (PARTITION BY category …)`). */
  async topProductsByCategory(criteria: SaleCriteria, roots: ReadonlyMap<number, number>, perCategory: number): Promise<SaleCategoryProductTotals[]> {
    const s = EN_SALE.as('top_sale');
    const p = EN_PRODUCT.as('top_product');
    const root = rootOf(p.CATEGORY_ID, roots);
    const rows = await SaleItemMapping.QUERY.aggregate(
      {
        groupBy: { categoryId: { over: () => root, kind: 'i64' }, productId: 'refId' },
        measures: {
          quantity: Measure.sum('quantity'),
          revenue: Measure.sum((i) => sql`${i.PRICE} * ${i.QUANTITY} - ${i.DISCOUNT}`),
        },
        where: (i, q, ctx) => q.join(s, i.SALE_ID.eq(s.ID)).join(p, p.ID.eq(i.REF_ID)).where(i.KIND.eq('product'), new SaleConditions(s, ctx).apply(criteria)),
        orderBy: [{ by: 'revenue', desc: true }, { by: 'productId' }],
        limit: perCategory,
        per: ['categoryId'],
      },
      this.reading.options,
    );
    return rows
      .filter((row) => row.categoryId !== null)
      .map((row) => ({
        categoryId: Number(row.categoryId),
        productId: Number(row.productId),
        quantity: Number(row.quantity ?? 0),
        revenue: Number(row.revenue ?? 0),
      }))
      .sort((a, b) => a.categoryId - b.categoryId || b.revenue - a.revenue || a.productId - b.productId);
  }
}
