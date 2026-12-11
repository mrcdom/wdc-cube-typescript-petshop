/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The sales in memory, with their items and payments (child tables, in cascade) and the derived item count.
 */
import {
  Sale,
  SaleCriteria,
  SaleOrderBy,
  SaleRepository,
  type ChildRow,
  type SaleDayTotals,
  type SaleItem,
  type SalePayment,
  type SalePaymentTotals,
  type SaleProductTotals,
} from 'petshop-backend-domain';
import { InvalidRequestException, Repository, type Criterion } from 'wdc-framework-domain';
import { MemoryCriterionTranslator, MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { MemoryScope } from '../base/memory_scope';
import { CashRegisterRepositoryImpl } from '../cash_register/cash_register_repository_impl';
import { CustomerRepositoryImpl } from '../customer/customer_repository_impl';
import type { StoredRow } from '../tables';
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

/** The items of a sale, by the sale's key (an index over the child table of the scope's database). */
const ITEMS_OF_SALE = MemoryScope.source((db) => db.child('sale_items')).index!((r) => r['saleId']);
/** The payments of a sale, by the sale's key. */
const PAYMENTS_OF_SALE = MemoryScope.source((db) => db.child('sale_payments')).index!((r) => r['saleId']);
const { compareKeys } = MemoryRepositoryBase;
const itemCountOf = (r: SaleRow) => ITEMS_OF_SALE.get(r.id).reduce((sum, item) => sum + (item['quantity'] as number), 0);

/** The keys of the sales with a child row that matches (one pass over the child table per query). */
function salesWith(table: 'sale_items' | 'sale_payments', matches: (row: ChildRow) => boolean): Set<unknown> {
  const ids = new Set<unknown>();
  for (const row of MemoryScope.current().db.child(table).rows()) if (matches(row)) ids.add(row['saleId']);
  return ids;
}

export class SaleRepositoryImpl extends MemoryRepositoryBase<Sale, SaleCriteria, number> implements SaleRepository {
  static readonly QUERY: MemoryQuery<Sale, SaleRow> = new MemoryQueryBuilder<Sale, SaleRow>()
    .setBeanFactory(() => new Sale())
    .setTable(MemoryScope.source((db) => db.tables.sales))
    .setOrdering((criteria) => SaleRepositoryImpl.orderingOf(criteria))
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
    .addI32(
      'total',
      (b) => b.total,
      (b, v) => (b.total = v),
      (r) => r.total,
    )
    .addStr(
      'at',
      (b) => b.at,
      (b, v) => (b.at = v),
      (r) => r.at,
    )
    // derived, read-only: the sum of the items' quantities
    .addI32(
      'itemCount',
      (b) => b.itemCount,
      (b, v) => (b.itemCount = v),
      (r) => itemCountOf(r),
    )
    .lazy((qb) => {
      qb.addBeanField(
        'unit',
        (b) => b.unit,
        (b, v) => (b.unit = v),
        UnitRepositoryImpl.QUERY,
        { parent: (r) => r.unitId, child: (r) => r.id },
        (key) => key.addI64('id', (r) => r.unitId),
      );
      qb.addBeanField(
        'cashRegister',
        (b) => b.cashRegister,
        (b, v) => (b.cashRegister = v),
        CashRegisterRepositoryImpl.QUERY,
        { parent: (r) => r.cashId, child: (r) => r.id },
        (key) => key.addI64('id', (r) => r.cashId),
      );
      qb.addBeanField(
        'seller',
        (b) => b.seller,
        (b, v) => (b.seller = v),
        UserRepositoryImpl.QUERY,
        { parent: (r) => r.sellerId, child: (r) => r.id },
        (key) => key.addI64('id', (r) => r.sellerId),
      );
      qb.addBeanField(
        'customer',
        (b) => b.customer,
        (b, v) => (b.customer = v),
        CustomerRepositoryImpl.QUERY,
        { parent: (r) => r.customerId, child: (r) => r.id },
        (key) => key.addI64('id', (r) => r.customerId),
      );
      qb.addBeanListField(
        'items',
        (b) => b.items,
        (b, v) => (b.items = v),
        SaleItemMapping.QUERY,
        { parent: (r) => r.id, child: (r) => r['saleId'] },
      );
      qb.addBeanListField(
        'payments',
        (b) => b.payments,
        (b, v) => (b.payments = v),
        SalePaymentMapping.QUERY,
        { parent: (r) => r.id, child: (r) => r['saleId'] },
      );
    })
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
    qb.addCriterion('saleId', (r) => r.id)
      .addCriterion('unitId', (r) => r.unitId)
      .addCriterion('cashId', (r) => r.cashId)
      .addCriterion('sellerId', (r) => r.sellerId)
      .addCriterion('customerId', (r) => r.customerId)
      .addCriterion('status', (r) => r.status)
      .addCriterion('at', (r) => r.at)
      // over the child tables: an item of the product, a payment of the method
      .addCriterionCondition('productId', (criterion: Criterion<unknown, unknown>) => {
        const onRef = MemoryCriterionTranslator.translate((row: ChildRow) => row['refId'], criterion);
        if (!onRef) return null;
        const ids = salesWith('sale_items', (row) => row['kind'] === 'product' && onRef(row));
        return (r) => ids.has(r.id);
      })
      .addCriterionCondition('paymentMethod', (criterion: Criterion<unknown, unknown>) => {
        const onMethod = MemoryCriterionTranslator.translate((row: ChildRow) => row['method'], criterion);
        if (!onMethod) return null;
        const ids = salesWith('sale_payments', onMethod);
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
    return this.inScope(() => SaleRepositoryImpl.QUERY.count(criteria));
  }

  async fetch(criteria: SaleCriteria, offset = 0, limit = 0): Promise<Sale[]> {
    const projection = MemoryRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return this.inScope(() => SaleRepositoryImpl.QUERY.fetch(criteria, projection, offset, limit));
  }

  // :: Aggregates (the reports and the dashboard): the same groups and order as SQL's

  async totalsByDay(criteria: SaleCriteria): Promise<SaleDayTotals[]> {
    return this.inScope(() => {
      const groups = new Map<string, SaleDayTotals>();
      for (const r of SaleRepositoryImpl.QUERY.rows(criteria)) {
        const day = r.at.slice(0, 10);
        const sellerId = r.sellerId ?? 0;
        const key = `${day}|${r.unitId}|${sellerId}`;
        let group = groups.get(key);
        if (!group) groups.set(key, (group = { day, unitId: r.unitId, sellerId, count: 0, total: 0, firstSaleId: r.id }));
        group.count++;
        group.total += r.total ?? 0;
        if (r.id < group.firstSaleId) group.firstSaleId = r.id;
      }
      return [...groups.values()].sort((a, b) => compareKeys([a.day, a.unitId, a.sellerId], [b.day, b.unitId, b.sellerId]));
    });
  }

  async paymentTotals(criteria: SaleCriteria): Promise<SalePaymentTotals[]> {
    return this.inScope(() => {
      const totals = new Map<string, SalePaymentTotals>();
      for (const r of SaleRepositoryImpl.QUERY.rows(criteria)) {
        for (const p of PAYMENTS_OF_SALE.get(r.id)) {
          const method = p['method'] as SalePaymentTotals['method'];
          let total = totals.get(method);
          if (!total) totals.set(method, (total = { method, amount: 0 }));
          total.amount += (p['amount'] as number | null) ?? 0;
        }
      }
      return [...totals.values()].sort((a, b) => compareKeys([a.method], [b.method]));
    });
  }

  async productTotals(criteria: SaleCriteria): Promise<SaleProductTotals[]> {
    return this.inScope(() => {
      const groups = new Map<string, SaleProductTotals>();
      for (const r of SaleRepositoryImpl.QUERY.rows(criteria)) {
        for (const item of ITEMS_OF_SALE.get(r.id)) {
          if (item['kind'] !== 'product') continue;
          const productId = item['refId'] as number;
          const position = item['pos'] as number;
          const quantity = item['quantity'] as number;
          const key = `${r.unitId}|${productId}`;
          let group = groups.get(key);
          if (!group) {
            group = { unitId: r.unitId, productId, lines: 0, quantity: 0, revenue: 0, firstSaleId: r.id, firstPosition: position };
            groups.set(key, group);
          }
          group.lines++;
          group.quantity += quantity;
          group.revenue += (item['price'] as number) * quantity - (item['discount'] as number);
          if (compareKeys([r.id, position], [group.firstSaleId, group.firstPosition]) < 0) {
            group.firstSaleId = r.id;
            group.firstPosition = position;
          }
        }
      }
      return [...groups.values()].sort((a, b) => compareKeys([a.unitId, a.firstSaleId, a.firstPosition], [b.unitId, b.firstSaleId, b.firstPosition]));
    });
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
    const ids = this.inScope(() => SaleRepositoryImpl.QUERY.rows(criteria).map((r) => r.id));
    this.deleteChildren(this.db.child('sale_items'), 'saleId', ids);
    this.deleteChildren(this.db.child('sale_payments'), 'saleId', ids);
    for (const id of ids) this.db.tables.sales.delete(id);
    return ids.length;
  }
}
