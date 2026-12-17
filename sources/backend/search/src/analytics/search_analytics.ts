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
 *   the Portuguese collation as code points), the ties by key.
 */
import {
  Sale,
  type PetshopAnalytics,
  type SaleCategoryProductTotals,
  type SaleCategoryTotals,
  type SaleCriteria,
  type SaleDayTotals,
  type SalePaymentTotals,
  type SaleProductTotals,
  type SaleRowField,
  type SaleRowOrder,
  type VisitCriteria,
  type VisitDayCounts,
  type VisitedBreed,
  type VisitServiceLines,
} from 'petshop-backend-domain';
import type { AnimalSize, PaymentMethod, SaleStatus } from 'petshop-shared-api';
import { Group, Measure, ProjectionValues, type AggregateValue } from 'wdc-persistence-domain';
import { EsCriterionTranslator as T, type DocQuery, type DocSort, type EsQuery } from 'wdc-persistence-elastic';
import { SaleConditions } from '../sale/sale_conditions';
import type { SaleDocument } from '../sale/sale_document';
import { LINE_SPAN } from '../sale/sale_documents';
import { VisitConditions } from '../visit/visit_conditions';
import type { VisitDocument } from '../visit/visit_document';

const PV = ProjectionValues.INSTANCE;

/** The most groups of the keys with few values (a key past its bound is read again by the composite aggregation). */
// prettier-ignore
const BOUNDS = {
  unitId:         64,
  sellerId:       512,
  method:         16,
  firstServiceId: 256,
  categoryId:     128,
  breedId:        1024,
  // past the catalog's 5 000 products: read by `terms` per unit (by partitions, when the buckets pass a response's)
  productId:      8192,
} as const;

/** How many sales one step of the export's `stream` reads. */
const EXPORT_BATCH = 5_000;

/** What the export reads of a sale's document: the row. */
// prettier-ignore
const ROW: SaleDocument = {
  id:           PV.i64,
  unitId:       PV.i64,
  unitName:     PV.str,
  cashId:       PV.i64,
  sellerId:     PV.i64,
  sellerName:   PV.str,
  customerId:   PV.i64,
  customerName: PV.str,
  status:       PV.str,
  total:        PV.i32,
  at:           PV.str,
  itemCount:    PV.i32,
  payments:     [{ method: PV.str, amount: PV.i32, installments: PV.i32 }],
};

/** A number of an aggregate's row (a count, a sum, a key); a null sum is 0. */
function num(value: AggregateValue | undefined): number {
  return value == null ? 0 : Number(value);
}

export class SearchAnalytics implements PetshopAnalytics {
  readonly #saleWhere: SaleConditions;
  readonly #visitWhere: VisitConditions;

  constructor(
    readonly sales: DocQuery<SaleDocument>,
    readonly visits: DocQuery<VisitDocument>,
  ) {
    this.#saleWhere = new SaleConditions(sales);
    this.#visitWhere = new VisitConditions(visits);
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
    const orderBy = [...order.map(({ field, desc }) => this.#sortOf(field, desc === true)), this.sales.field('id').asc()];
    for await (const doc of this.sales.stream(ROW, this.#saleWhere.apply(criteria), { orderBy, first, batch: Math.min(first, EXPORT_BATCH) })) {
      yield saleOf(doc);
    }
  }

  /** The sort of a field of the rows: its sort key for a name, the value itself for the others. */
  #sortOf(field: SaleRowField, desc: boolean): DocSort {
    const f = (name: keyof SaleDocument & string) => (desc ? this.sales.field(name).desc() : this.sales.field(name).asc());
    switch (field) {
      case 'sellerName':
        return f('sellerSort');
      case 'customerName':
        return f('customerSort');
      case 'unitName':
        return f('unitSort');
      default:
        return f(field);
    }
  }

  /** The sales of the criteria and, inside the items' aggregation, only the items of products. */
  #productItems(criteria: SaleCriteria): EsQuery | null {
    const items = this.sales.nested('items');
    return T.and([this.#saleWhere.apply(criteria), items.where({ term: { [items.field('kind').exact]: 'product' } })]);
  }

  // :: Visits

  async visitCountsByDay(criteria: VisitCriteria): Promise<VisitDayCounts[]> {
    const rows = await this.visits.aggregate(
      {
        groupBy: { day: Group.day('day'), firstServiceId: 'firstServiceId' },
        measures: { count: Measure.count() },
        where: this.#visitWhere.apply(criteria),
      },
      { groupsPerKey: { firstServiceId: BOUNDS.firstServiceId } },
    );
    // by day, then service, `null` last
    const serviceKey = (id: number | null) => (id === null ? Infinity : id);
    return rows
      .map((row) => ({
        day: String(row.day).slice(0, 10),
        firstServiceId: row.firstServiceId === null ? null : num(row.firstServiceId),
        count: num(row.count),
      }))
      .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : serviceKey(a.firstServiceId) - serviceKey(b.firstServiceId)));
  }

  async visitServiceLines(criteria: VisitCriteria): Promise<VisitServiceLines[]> {
    const rows = await this.visits.aggregate({
      groupBy: { unitId: 'services.unitId', serviceId: 'services.serviceId', size: 'services.petSize' },
      measures: { lines: Measure.count(), firstLine: Measure.min('services.line') },
      where: this.#visitWhere.apply(criteria),
    });
    return (
      rows
        // lines without a service, and visits whose pet is gone (no size), are left out, as SQL's joins leave them
        .filter((row) => row.serviceId !== null && row.size !== null)
        .map((row) => {
          const firstLine = num(row.firstLine);
          return {
            unitId: num(row.unitId),
            serviceId: num(row.serviceId),
            size: String(row.size) as AnimalSize,
            lines: num(row.lines),
            firstVisitId: Math.floor(firstLine / LINE_SPAN),
            firstPosition: firstLine % LINE_SPAN,
          };
        })
        .sort((a, b) => a.unitId - b.unitId || a.firstVisitId - b.firstVisitId || a.firstPosition - b.firstPosition)
    );
  }

  async visitedPetsByBreed(criteria: VisitCriteria): Promise<VisitedBreed[]> {
    const rows = await this.visits.aggregate(
      {
        groupBy: { breedId: 'breedId' },
        measures: { pets: Measure.countDistinct('petId') },
        where: this.#visitWhere.apply(criteria),
      },
      { groupsPerKey: { breedId: BOUNDS.breedId } },
    );
    return rows
      .filter((row) => row.breedId !== null)
      .map((row) => ({ breedId: num(row.breedId), pets: num(row.pets) }))
      .sort((a, b) => a.breedId - b.breedId);
  }
}

/** The sale bean of a document read with `ROW`, as the SQL repository reads the row. */
function saleOf(doc: SaleDocument): Sale {
  const sale = new Sale();
  sale.id = doc.id!;
  sale.unit = { id: doc.unitId!, ...(doc.unitName !== undefined && { name: doc.unitName }) };
  if (doc.cashId !== undefined) sale.cashRegister = { id: doc.cashId };
  if (doc.sellerId !== undefined) sale.seller = { id: doc.sellerId, ...(doc.sellerName !== undefined && { name: doc.sellerName }) };
  if (doc.customerId !== undefined) sale.customer = { id: doc.customerId, ...(doc.customerName !== undefined && { name: doc.customerName }) };
  sale.status = doc.status as SaleStatus;
  sale.total = doc.total ?? 0;
  sale.at = doc.at ?? '';
  sale.itemCount = doc.itemCount ?? 0;
  sale.payments = (doc.payments ?? []).map((p) => ({ method: p.method as PaymentMethod, amount: p.amount ?? 0, installments: p.installments ?? 1 }));
  return sale;
}
