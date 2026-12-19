/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PetshopRepo.analytics` over the index (the search side holds the facts: Elasticsearch): each read one `aggregate`
 * of `wdc-persistence-elastic`, answering what the SQL repositories' aggregates answer for the same criteria.
 *
 * - Over the sales: by day (`Group.day`, a `date_histogram`), unit and seller; over the nested payments by method; over
 *   the nested items (only those of products: the criterion over the list is said again inside it) by unit and product,
 *   by top category, with the distinct customers (`countDistinct`, exact), and a top-N of products within each top
 *   category (`per`: every group is read, the cut is exact, as SQL's `row_number() OVER (PARTITION BY …)`).
 * - Over the visits: by day and first service; over the nested service lines by unit, service and the pet's size; the
 *   distinct pets per breed.
 * - The keys whose values are few (units, sellers, methods, services, categories, breeds) are bounded
 *   (`groupsPerKey`): read by `terms` nested under the date's `date_histogram`, as a query written by hand reads them; a
 *   key past its bound is read again by the composite aggregation, so the answer stays exact.
 * - The rows come back in SQL's order (the aggregate's own is by its keys, the nulls last): sorted here as each SQL
 *   statement orders them, and a null group SQL has no row for (a sale without a seller is seller 0) mapped as SQL does.
 * - The export reads the index by `stream` (a point in time, `search_after`), in the order of the sort keys (`sortKey`:
 *   the Portuguese collation as code points), the ties by key (`sale_export.ts`).
 *
 * The visits' reads are `visit_index_aggregates.ts`'s; the keys' bounds, `aggregate_bounds.ts`.
 */
import type {
  PetshopAnalytics,
  Sale,
  SaleCategoryProductTotals,
  SaleCategoryTotals,
  SaleCriteria,
  SaleDayTotals,
  SalePaymentTotals,
  SaleProductTotals,
  SaleRowOrder,
  VisitCriteria,
  VisitDayCounts,
  VisitedBreed,
  VisitServiceLines,
} from 'petshop-backend-domain';
import type { PaymentMethod } from 'petshop-shared-api';
import { Group, Measure } from 'wdc-persistence-domain';
import { EsCriterionTranslator as T, type DocQuery, type EsQuery } from 'wdc-persistence-elastic';
import { SaleConditions } from '../sale/sale_conditions';
import type { SaleDocument } from '../sale/sale_document';
import { LINE_SPAN } from '../sale/sale_documents';
import type { VisitDocument } from '../visit/visit_document';
import { BOUNDS, num } from './aggregate_bounds';
import { exportedSales } from './sale_export';
import { VisitIndexAggregates } from './visit_index_aggregates';

export class SearchAnalytics implements PetshopAnalytics {
  readonly #saleWhere: SaleConditions;
  readonly #visits: VisitIndexAggregates;

  constructor(
    readonly sales: DocQuery<SaleDocument>,
    readonly visits: DocQuery<VisitDocument>,
  ) {
    this.#saleWhere = new SaleConditions(sales);
    this.#visits = new VisitIndexAggregates(visits);
  }

  // :: Sales

  async saleTotalsByDay(criteria: SaleCriteria): Promise<SaleDayTotals[]> {
    const rows = await this.sales.aggregate(
      {
        groupBy: { day: Group.day('day'), unitId: 'unitId', sellerId: 'sellerId' },
        measures: { count: Measure.count(), total: Measure.sum('total'), firstSaleId: Measure.min('id') },
        where: this.#saleWhere.apply(criteria),
      },
      { groupsPerKey: { unitId: BOUNDS.unitId, sellerId: BOUNDS.sellerId } },
    );
    return rows
      .map((row) => ({
        day: String(row.day).slice(0, 10),
        unitId: num(row.unitId),
        // SQL's `COALESCE(seller, 0)`
        sellerId: num(row.sellerId),
        count: num(row.count),
        total: num(row.total),
        firstSaleId: num(row.firstSaleId),
      }))
      .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.unitId - b.unitId || a.sellerId - b.sellerId));
  }

  async salePaymentTotals(criteria: SaleCriteria): Promise<SalePaymentTotals[]> {
    const rows = await this.sales.aggregate(
      {
        groupBy: { method: 'payments.method' },
        measures: { amount: Measure.sum('payments.amount') },
        where: this.#saleWhere.apply(criteria),
      },
      { groupsPerKey: { method: BOUNDS.method } },
    );
    return rows
      .map((row) => ({ method: String(row.method) as PaymentMethod, amount: num(row.amount) }))
      .sort((a, b) => (a.method < b.method ? -1 : a.method > b.method ? 1 : 0));
  }

  async saleProductTotals(criteria: SaleCriteria): Promise<SaleProductTotals[]> {
    const rows = await this.sales.aggregate(
      {
        groupBy: { unitId: 'items.unitId', productId: 'items.refId' },
        measures: {
          lines: Measure.count(),
          quantity: Measure.sum('items.quantity'),
          revenue: Measure.sum('items.revenue'),
          firstLine: Measure.min('items.line'),
        },
        where: this.#productItems(criteria),
      },
      { groupsPerKey: { unitId: BOUNDS.unitId, productId: BOUNDS.productId } },
    );
    return rows
      .map((row) => {
        const firstLine = num(row.firstLine);
        return {
          unitId: num(row.unitId),
          productId: num(row.productId),
          lines: num(row.lines),
          quantity: num(row.quantity),
          revenue: num(row.revenue),
          firstSaleId: Math.floor(firstLine / LINE_SPAN),
          firstPosition: firstLine % LINE_SPAN,
        };
      })
      .sort((a, b) => a.unitId - b.unitId || a.firstSaleId - b.firstSaleId || a.firstPosition - b.firstPosition);
  }

  async saleCategoryTotals(criteria: SaleCriteria): Promise<SaleCategoryTotals[]> {
    const rows = await this.sales.aggregate(
      {
        groupBy: { categoryId: 'items.topCategoryId' },
        measures: {
          lines: Measure.count(),
          quantity: Measure.sum('items.quantity'),
          revenue: Measure.sum('items.revenue'),
          customers: Measure.countDistinct('items.customerId'),
        },
        where: this.#productItems(criteria),
      },
      { groupsPerKey: { categoryId: BOUNDS.categoryId } },
    );
    return rows
      .filter((row) => row.categoryId !== null)
      .map((row) => ({
        categoryId: num(row.categoryId),
        lines: num(row.lines),
        quantity: num(row.quantity),
        revenue: num(row.revenue),
        customers: num(row.customers),
      }))
      .sort((a, b) => b.revenue - a.revenue || a.categoryId - b.categoryId);
  }

  async topProductsByCategory(criteria: SaleCriteria, perCategory: number): Promise<SaleCategoryProductTotals[]> {
    const rows = await this.sales.aggregate(
      {
        groupBy: { categoryId: 'items.topCategoryId', productId: 'items.refId' },
        measures: { quantity: Measure.sum('items.quantity'), revenue: Measure.sum('items.revenue') },
        where: this.#productItems(criteria),
        orderBy: [{ by: 'revenue', desc: true }, { by: 'productId' }],
        limit: perCategory,
        per: ['categoryId'],
      },
      { groupsPerKey: { categoryId: BOUNDS.categoryId, productId: BOUNDS.productId } },
    );
    return rows
      .filter((row) => row.categoryId !== null)
      .map((row) => ({ categoryId: num(row.categoryId), productId: num(row.productId), quantity: num(row.quantity), revenue: num(row.revenue) }))
      .sort((a, b) => a.categoryId - b.categoryId || b.revenue - a.revenue || a.productId - b.productId);
  }

  saleCount(criteria: SaleCriteria): Promise<number> {
    return this.sales.fetchCount(this.#saleWhere.apply(criteria));
  }

  async *saleRows(criteria: SaleCriteria, order: readonly SaleRowOrder[], first: number): AsyncIterable<Sale> {
    if (first <= 0) return;
    yield* exportedSales(this.sales, this.#saleWhere.apply(criteria), order, first);
  }

  /** The sales of the criteria and, inside the items' aggregation, only the items of products. */
  #productItems(criteria: SaleCriteria): EsQuery | null {
    const items = this.sales.nested('items');
    return T.and([this.#saleWhere.apply(criteria), items.where({ term: { [items.field('kind').exact]: 'product' } })]);
  }

  // :: Visits (`visit_index_aggregates.ts`)

  visitCountsByDay(criteria: VisitCriteria): Promise<VisitDayCounts[]> {
    return this.#visits.countsByDay(criteria);
  }

  visitServiceLines(criteria: VisitCriteria): Promise<VisitServiceLines[]> {
    return this.#visits.serviceLines(criteria);
  }

  visitedPetsByBreed(criteria: VisitCriteria): Promise<VisitedBreed[]> {
    return this.#visits.visitedPetsByBreed(criteria);
  }
}
