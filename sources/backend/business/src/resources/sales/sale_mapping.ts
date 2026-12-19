/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Common reads and mappings of the `sales` subject, used by more than one implementation: finding the sale (404), the detail
 * with the items, the body's items with the catalog price, the periods and the query of the list and the export. What
 * belongs to a single action stays in its implementation.
 */
import {
  SALE_PERIODS,
  SALE_SORT_FIELDS,
  SaleErrors,
  type RestOutcome,
  type SaleDetail,
  type SaleFilters,
  type SaleItem,
  type SalePeriod,
  type SaleStatus,
  type SaleSummary,
} from 'petshop-shared-api';
import { SIZES } from 'petshop-shared-api';
import { SaleCriteria, type Sale } from 'petshop-backend-domain';
import { fail } from '../../rest/resource';
import type { SortableFields } from '../../query';
import { assertUnit, type Caller } from '../../rest/params';
import { addDays } from 'petshop-backend-domain/util/dates';
import { int, objects, oneOf } from '../../validate';
import { saleDetailProjection, saleItemName, saleItemOf, saleRowOf, saleRowsOf, serviceById } from '../shared-data';
import { ProjectionValues } from 'wdc-persistence-domain';

const PV = ProjectionValues.INSTANCE;

export { SALE_PERIODS };

/** Sortable fields of the list and the export. */
export const SALE_SORT: SortableFields<SaleSummary, typeof SALE_SORT_FIELDS> = {
  id: (r) => r.id,
  at: (r) => r.at,
  total: (r) => r.total,
  sellerName: (r) => r.sellerName,
  customerName: (r) => r.customerName,
  unitName: (r) => r.unitName,
  itemCount: (r) => r.itemCount,
  status: (r) => r.status,
};

/** Row cap of the export. */
export const SALE_EXPORT_LIMIT = 20_000;

/** First day (inclusive) of a period ending today. */
export function periodStart(period: SalePeriod, today: string): string {
  switch (period) {
    case 'today':
      return today;
    case '7d':
      return addDays(today, -6);
    case '30d':
      return addDays(today, -29);
    case 'month':
      return `${today.slice(0, 8)}01`;
    case '90d':
      return addDays(today, -89);
    case '6m':
      return addDays(today, -182);
  }
}

/** A sale of one of the user's units (the bean, with the detail's projection unless another is given); otherwise, 404. */
export async function findSale(caller: Caller, id: number, projection: Sale = saleDetailProjection()): Promise<Sale> {
  // the unit's id is always asked for: the access check reads it
  const unit = projection.unit ? { ...projection.unit, id: PV.i64 } : { id: PV.i64 };
  // prettier-ignore
  const sale = await caller.repo.sales.fetchById(id, { ...projection, unit });
  if (!sale || !caller.user.unitIds.includes(sale.unit?.id ?? -1)) throw fail(SaleErrors.NotFound, 'notFound.sale');
  return sale;
}

/** The sale with its items (name and subtotal), from a bean fetched with `saleDetailProjection`. */
export async function saleDetail(caller: Caller, sale: Sale): Promise<SaleDetail> {
  const items = (sale.items ?? []).map((bean) => {
    const i = saleItemOf(bean);
    return { ...i, name: saleItemName(bean, caller.repo.context.locale), subtotal: i.price * i.quantity - i.discount };
  });
  return { ...saleRowOf(sale), items };
}

/** The detail of the sale with this id (after a write: read again in one query). */
export async function saleDetailById(caller: Caller, id: number): Promise<SaleDetail> {
  // prettier-ignore
  const sale = await caller.repo.sales.fetchById(id, saleDetailProjection());
  return saleDetail(caller, sale!);
}

/** The customer from the body (`customerId`): `null` without a customer; nonexistent, 422. */
export async function readCustomerId(caller: Caller, body: Record<string, unknown>): Promise<number | null> {
  const customerId = body['customerId'] === undefined || body['customerId'] === null ? null : int(body, 'customerId', { label: 'buyer' });
  // prettier-ignore
  if (customerId !== null && !(await caller.repo.customers.fetchById(customerId, { id: PV.i64 }))) throw fail(SaleErrors.CustomerMissing, 'sales.customerMissing');
  return customerId;
}

/**
 * The body's items, with the catalog price. A service's price depends on the size (`size`); without a size, the
 * service that was already at the same position in the sale keeps the price it had — the size is not stored in the
 * item, and the POS resends the whole list on every change.
 */
export async function readItems(caller: Caller, body: Record<string, unknown>, current: readonly SaleItem[] = []): Promise<SaleItem[]> {
  const result: SaleItem[] = [];
  for (const [index, o] of objects(body, 'items', { label: 'items' }).entries()) {
    const kind = oneOf(o, 'kind', ['product', 'service'] as const, { label: 'itemKind' });
    const refId = int(o, 'refId', { label: 'item' });
    const quantity = int(o, 'quantity', { label: 'quantity', min: 1, max: 999 });
    let price: number;
    if (kind === 'product') {
      // prettier-ignore
      const product = await caller.repo.products.fetchById(refId, { id: PV.i64, price: PV.i32, active: PV.bool });

      if (!product || !product.active) throw fail(SaleErrors.ProductMissing, 'sales.productMissing');
      price = product.price ?? 0;
    } else {
      const service = await serviceById(caller.repo, refId);
      if (!service) throw fail(SaleErrors.ServiceMissing, 'sales.serviceMissing');
      const size = oneOf(o, 'size', SIZES, { label: 'size', required: false });
      const before = current[index];
      const kept = !size && before?.kind === 'service' && before.refId === refId ? before : undefined;
      price = kept ? kept.price : service.prices[size ?? 'M'];
    }
    const discount = int(o, 'discount', { label: 'discount', min: 0, required: false }) ?? 0;
    if (discount > price * quantity) throw fail(SaleErrors.DiscountTooHigh, 'sales.discountTooHigh');
    result.push({ kind, refId, quantity, price, discount });
  }
  return result;
}

/** The criteria of the action's filters over the user's units (or the unit asked for, checked), but the status and the search. */
export async function saleFilterCriteria(
  caller: Caller,
  filters: SaleFilters<RestOutcome, unknown>,
): Promise<{ units: number[]; ofUnit: (u: number | number[]) => SaleCriteria }> {
  const unitId = filters.unit;
  if (unitId !== undefined) await assertUnit(caller, unitId);
  const units = unitId === undefined ? caller.user.unitIds : [unitId];
  const today = caller.repo.context.now().slice(0, 10);
  const period = filters.period;
  const from = filters.from ?? (period ? periodStart(period, today) : undefined);
  const to = filters.to;
  const toNext = to ? addDays(to, 1) : undefined;
  // the filters of a unit (or of some units) but the status
  // prettier-ignore
  const ofUnit = (u: number | number[]) => (Array.isArray(u) ? new SaleCriteria().unitId().in(u) : new SaleCriteria().unitId().eq(u))
    .at().ge(from)
    .at().lt(toNext)
    .sellerId().eq(filters.seller)
    .customerId().eq(filters.customer)
    .paymentMethod().eq(filters.method || undefined);
  return { units, ofUnit };
}

/** The status of the action's filters: the one asked for, or every one but drafts. */
export function withStatus(criteria: SaleCriteria, status: SaleStatus | undefined): SaleCriteria {
  return status ? criteria.status().eq(status) : criteria.status().ne('draft');
}

/**
 * Sales of the action's filters (`unit`, `period` or `from`/`to`, `seller`, `method`, `status`, `customer`) and the
 * search (`SaleCriteria.search`, in the query); `sum` is the total of the paid ones, before the search: of the rows
 * when there is no search, otherwise summed by the analytics (`saleTotalsByDay`) without reading the sales.
 */
export async function filteredSales(caller: Caller, filters: SaleFilters<RestOutcome, unknown>): Promise<{ rows: SaleSummary[]; sum: number }> {
  const { units, ofUnit } = await saleFilterCriteria(caller, filters);
  const status = filters.status;
  const searching = !!filters.search?.trim();
  // one query per unit, in unit order (the same as before, which breaks sorting ties); the rows with their names
  const rows: SaleSummary[] = [];
  for (const u of units) rows.push(...(await saleRowsOf(caller.repo, withStatus(ofUnit(u).search().words(filters.search), status))));
  if (!searching) return { rows, sum: rows.reduce((acc, r) => acc + (r.status === 'paid' ? r.total : 0), 0) };
  // the paid ones of the filters (none when the status asked for is another)
  let sum = 0;
  if (!status || status === 'paid') {
    for (const u of units) for (const day of await caller.repo.analytics.saleTotalsByDay(ofUnit(u).status().eq('paid'))) sum += day.total;
  }
  return { rows, sum };
}
