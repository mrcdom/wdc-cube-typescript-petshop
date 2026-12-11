/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The sales in memory, with their items and payments (child tables, in cascade) and the derived item count.
 */
import { SALE_STATUSES, Sale,
  SaleCriteria,
  SaleOrderBy,
  SaleRepository,
  type ChildRow,
  type SaleDayTotals,
  type SaleItem,
  type SalePayment,
  type SalePaymentTotals,
  type SaleProductTotals, } from 'petshop-backend-domain';
import { InvalidRequestException, Repository, type Criterion } from 'wdc-framework-domain';
import { Measure, MemoryCriterionTranslator, MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type MemoryQueryContext, type SortKey } from 'wdc-framework-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { tableIndex } from '../base/table_index';
import { CashRegisterRepositoryImpl } from '../cash_register/cash_register_repository_impl';
import { CustomerRepositoryImpl } from '../customer/customer_repository_impl';
import type { MemoryDb, StoredRow } from '../tables';
import { UnitRepositoryImpl } from '../unit/unit_repository_impl';
import { UserRepositoryImpl } from '../user/user_repository_impl';
import { SaleItemMapping } from './sale_item_mapping';
import { SalePaymentMapping } from './sale_payment_mapping';

type SaleRow = StoredRow<'sales'>;
const changed = Repository.changed;

/** The owned lists as values (what `update` compares to decide whether to rewrite them). */
const itemsOf = (s: Sale) => s.items?.map((i) => [i.kind, i.refId, i.quantity, i.price, i.discount]);
const paymentsOf = (s: Sale) => s.payments?.map((p) => [p.method, p.amount, p.installments]);
const itemRow = (item: SaleItem): ChildRow => ({
  kind: item.kind ?? null,
  refId: item.refId ?? null,
  quantity: item.quantity ?? null,
  price: item.price ?? null,
  discount: item.discount ?? 0,
});
const paymentRow = (payment: SalePayment): ChildRow => ({
  method: payment.method ?? null,
  amount: payment.amount ?? null,
  installments: payment.installments ?? 1,
});

/** The sale of a child row (the index of the item count). */
const saleOfRow = (r: ChildRow) => r['saleId'];
const itemCountOf = (r: SaleRow, ctx: MemoryQueryContext) =>
  tableIndex(ctx.ambient.db.child('sale_items'), saleOfRow)
    .get(r.id)
    .reduce((sum, item) => sum + (item['quantity'] as number), 0);

/** `productTotals`' first line as one number: sale key × `LINE_SPAN` + position (a sale has fewer lines). */
const LINE_SPAN = 1_000_000;

/** The keys of the sales with a child row that matches (one pass over the child table per query). */
function salesWith(db: MemoryDb, table: 'sale_items' | 'sale_payments', matches: (row: ChildRow) => boolean): Set<unknown> {
  const ids = new Set<unknown>();
  for (const row of db.child(table).rows()) if (matches(row)) ids.add(row['saleId']);
  return ids;
}

export class SaleRepositoryImpl extends MemoryRepositoryBase<Sale, SaleCriteria, number> implements SaleRepository {
  // prettier-ignore
  static readonly QUERY: MemoryQuery<Sale, SaleRow> = new MemoryQueryBuilder<Sale, SaleRow>()
    .setBeanFactory(() => new Sale())
    .setTable((ctx) => ctx.ambient.db.tables.sales)
    .setOrdering((criteria) => SaleRepositoryImpl.orderingOf(criteria))
    .addI64('id',        (r) => r.id)
    .addEnm('status',    SALE_STATUSES, (r) => r.status)
    .addI32('total',     (r) => r.total)
    .addStr('at',        (r) => r.at)
    // derived, read-only: the sum of the items' quantities
    .addI32('itemCount', (r, ctx) => itemCountOf(r, ctx))
    .lazy((qb) => qb
      .addBeanField    ('unit',         UnitRepositoryImpl.QUERY,         { parent: (r) => r.unitId, child: (r) => r.id },     UnitRepositoryImpl.QUERY.applyConditions,         (k) => k.addI64('id', (r) => r.unitId))
      .addBeanField    ('cashRegister', CashRegisterRepositoryImpl.QUERY, { parent: (r) => r.cashId, child: (r) => r.id },     CashRegisterRepositoryImpl.QUERY.applyConditions, (k) => k.addI64('id', (r) => r.cashId))
      .addBeanField    ('seller',       UserRepositoryImpl.QUERY,         { parent: (r) => r.sellerId, child: (r) => r.id },   UserRepositoryImpl.QUERY.applyConditions,         (k) => k.addI64('id', (r) => r.sellerId))
      .addBeanField    ('customer',     CustomerRepositoryImpl.QUERY,     { parent: (r) => r.customerId, child: (r) => r.id }, CustomerRepositoryImpl.QUERY.applyConditions,     (k) => k.addI64('id', (r) => r.customerId))
      .addBeanListField('items',        SaleItemMapping.QUERY,            { parent: (r) => r.id, child: (r) => r['saleId'] })
      .addBeanListField('payments',     SalePaymentMapping.QUERY,         { parent: (r) => r.id, child: (r) => r['saleId'] }))
    .lazy((qb) => SaleRepositoryImpl.applyConditions(qb))
    .build();

  /** The provisioned ordering (`SaleOrderBy`), with the key as tie-breaker; none: by key. */
  static orderingOf(criteria: unknown): SortKey<SaleRow>[] {
    if (!(criteria instanceof SaleCriteria) || !criteria.orderBy) return [MemoryOrder.asc((r) => r.id)];
    if (criteria.orderBy === SaleOrderBy.MOST_RECENT_FIRST) return [MemoryOrder.desc((r) => r.at), MemoryOrder.asc((r) => r.id)];
    throw new InvalidRequestException(`sales: unknown order: ${criteria.orderBy}`);
  }

  // :: Conditions (the criteria's fields over the row; a collection of sales filters with these too)

  static applyConditions(qb: MemoryQueryBuilder<Sale, SaleRow>): void {
    qb.addKeyCriterion('saleId', (r) => r.id)
      .addCriterion('unitId', (r) => r.unitId)
      .addCriterion('cashId', (r) => r.cashId)
      .addCriterion('sellerId', (r) => r.sellerId)
      .addCriterion('customerId', (r) => r.customerId)
      .addCriterion('status', (r) => r.status)
      .addCriterion('at', (r) => r.at)
      // over the child tables: an item of the product, a payment of the method
      .addCriterionCondition('productId', (criterion: Criterion<unknown, unknown>, ctx) => {
        const onRef = MemoryCriterionTranslator.translate((row: ChildRow) => row['refId'], criterion);
        if (!onRef) return null;
        const ids = salesWith(ctx.ambient.db, 'sale_items', (row) => row['kind'] === 'product' && onRef(row));
        return (r) => ids.has(r.id);
      })
      .addCriterionCondition('paymentMethod', (criterion: Criterion<unknown, unknown>, ctx) => {
        const onMethod = MemoryCriterionTranslator.translate((row: ChildRow) => row['method'], criterion);
        if (!onMethod) return null;
        const ids = salesWith(ctx.ambient.db, 'sale_payments', onMethod);
        return (r) => ids.has(r.id);
      });
  }

  // :: SaleRepository

  newProjection(): Sale {
    return SaleRepository.newProjection();
  }

  fetchById(id: number, projection?: Sale | null): Promise<Sale | null> {
    return SaleRepository.fetchById(this, id, projection);
  }

  async count(criteria: SaleCriteria): Promise<number> {
    return SaleRepositoryImpl.QUERY.count(criteria, { projection: criteria?.projection, ...this.options() });
  }

  async fetch(criteria: SaleCriteria, offset = 0, limit = 0): Promise<Sale[]> {
    const projection = MemoryRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return SaleRepositoryImpl.QUERY.fetch(criteria, projection, { offset, limit, ...this.options() });
  }

  // :: Aggregates (the reports and the dashboard): the same groups and order as SQL's

  async totalsByDay(criteria: SaleCriteria): Promise<SaleDayTotals[]> {
    const rows = SaleRepositoryImpl.QUERY.aggregate(
      {
        groupBy: { day: (r) => r.at.slice(0, 10), unitId: (r) => r.unitId, sellerId: (r) => r.sellerId ?? 0 },
        measures: { count: Measure.count(), total: Measure.sum('total'), firstSaleId: Measure.min('id') },
        where: criteria,
      },
      this.options(),
    );
    return rows.map((row) => ({
      day: String(row.day),
      unitId: Number(row.unitId),
      sellerId: Number(row.sellerId),
      count: Number(row.count),
      total: Number(row.total ?? 0),
      firstSaleId: Number(row.firstSaleId),
    }));
  }

  async paymentTotals(criteria: SaleCriteria): Promise<SalePaymentTotals[]> {
    const sales = this.#salesOf(criteria);
    const rows = SalePaymentMapping.QUERY.aggregate(
      { groupBy: { method: 'method' }, measures: { amount: Measure.sum('amount') }, where: (p) => sales.has(p['saleId'] as number) },
      this.options(),
    );
    return rows.map((row) => ({ method: String(row.method) as SalePaymentTotals['method'], amount: Number(row.amount ?? 0) }));
  }

  async productTotals(criteria: SaleCriteria): Promise<SaleProductTotals[]> {
    const sales = this.#salesOf(criteria);
    const rows = SaleItemMapping.QUERY.aggregate(
      {
        groupBy: { unitId: (i) => sales.get(i['saleId'] as number)!.unitId, productId: (i) => i['refId'] },
        measures: {
          lines: Measure.count(),
          quantity: Measure.sum('quantity'),
          revenue: Measure.sum((i) => (i['price'] as number) * (i['quantity'] as number) - (i['discount'] as number)),
          // the first line in (sale, position) order, as one comparable number (as SQL)
          firstLine: Measure.min((i) => (i['saleId'] as number) * LINE_SPAN + (i['pos'] as number)),
        },
        where: (i) => i['kind'] === 'product' && sales.has(i['saleId'] as number),
        orderBy: [{ by: 'unitId' }, { by: 'firstLine' }],
      },
      this.options(),
    );
    return rows.map((row) => ({
      unitId: Number(row.unitId),
      productId: Number(row.productId),
      lines: Number(row.lines),
      quantity: Number(row.quantity ?? 0),
      revenue: Number(row.revenue ?? 0),
      firstSaleId: Math.floor(Number(row.firstLine) / LINE_SPAN),
      firstPosition: Number(row.firstLine) % LINE_SPAN,
    }));
  }

  /** The sales the criteria select, by key. */
  #salesOf(criteria: SaleCriteria): Map<number, SaleRow> {
    return new Map(SaleRepositoryImpl.QUERY.rows(criteria, null, this.options()).map((r) => [r.id, r]));
  }

  async insert(sale: Sale): Promise<boolean> {
    const table = this.db.tables.sales;
    sale.id ??= table.nextId();
    table.insert({
      id: sale.id,
      unitId: sale.unit?.id as number,
      cashId: sale.cashRegister?.id ?? null,
      sellerId: sale.seller?.id as number,
      customerId: sale.customer?.id ?? null,
      status: sale.status ?? 'draft',
      total: sale.total ?? 0,
      at: sale.at ?? '',
    });
    this.insertChildren(this.db.child('sale_items'), 'saleId', sale.id, sale.items, itemRow);
    this.insertChildren(this.db.child('sale_payments'), 'saleId', sale.id, sale.payments, paymentRow);
    return true;
  }

  async update(newBean: Sale, oldBean?: Sale | null, projection?: Sale | null): Promise<boolean> {
    const id = MemoryRepositoryBase.requireKey(newBean?.id, 'update of Sale');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    if (!this.db.tables.sales.has(id)) return false;
    const changes: Partial<SaleRow> = {};
    if (changed(newBean, oldBean, projection, (s) => s.unit?.id)) changes.unitId = newBean.unit?.id as number;
    if (changed(newBean, oldBean, projection, (s) => s.cashRegister?.id)) changes.cashId = newBean.cashRegister?.id ?? null;
    if (changed(newBean, oldBean, projection, (s) => s.seller?.id)) changes.sellerId = newBean.seller?.id as number;
    if (changed(newBean, oldBean, projection, (s) => s.customer?.id)) changes.customerId = newBean.customer?.id ?? null;
    if (changed(newBean, oldBean, projection, (s) => s.status)) changes.status = newBean.status ?? 'draft';
    if (changed(newBean, oldBean, projection, (s) => s.total)) changes.total = newBean.total ?? 0;
    if (changed(newBean, oldBean, projection, (s) => s.at)) changes.at = newBean.at ?? '';
    let updated = Object.keys(changes).length > 0 && this.db.tables.sales.patch(id, changes);
    // the owned lists: rewritten when projected and changed
    if (changed(newBean, oldBean, projection, itemsOf)) {
      this.replaceChildren(this.db.child('sale_items'), 'saleId', id, newBean.items, itemRow);
      updated = true;
    }
    if (changed(newBean, oldBean, projection, paymentsOf)) {
      this.replaceChildren(this.db.child('sale_payments'), 'saleId', id, newBean.payments, paymentRow);
      updated = true;
    }
    return updated;
  }

  async delete(criteria: SaleCriteria): Promise<number> {
    // sales go by any of their fields, but not by none: empty criteria would delete every sale
    if (!MemoryRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of Sale without any criterion');
    const ids = SaleRepositoryImpl.QUERY.rows(criteria, null, this.options()).map((r) => r.id);
    this.deleteChildren(this.db.child('sale_items'), 'saleId', ids);
    this.deleteChildren(this.db.child('sale_payments'), 'saleId', ids);
    for (const id of ids) this.db.tables.sales.delete(id);
    return ids.length;
  }
}
