/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The sales over SQL, with their items and payments (child tables, in cascade) and the derived item count.
 */
import { SALE_STATUSES, Sale,
  SaleCriteria,
  SaleOrderBy,
  SaleRepository,
  type SaleDayTotals,
  type SaleItem,
  type SalePayment,
  type SalePaymentTotals,
  type SaleProductTotals, } from 'petshop-backend-domain';
import { InvalidRequestException, Repository, RowCap } from 'wdc-framework-domain';
import { CriterionTranslator, deleteFrom, exists, inline, insertInto, JsonQueryBuilder, Measure, nextval, noCondition, select, selectOne, sql, update, type ColumnSetter, type Condition, type Field, type Insert, type JsonChildQueryBuilder, type JsonQuery, type QueryContext, type SortField } from 'wdc-framework-sql';
import { SqlRepositoryBase } from '../base/sql_repository_base';
import { CashRegisterRepositoryImpl } from '../cash_register/cash_register_repository_impl';
import { CustomerRepositoryImpl } from '../customer/customer_repository_impl';
import { UnitRepositoryImpl } from '../unit/unit_repository_impl';
import { UserRepositoryImpl } from '../user/user_repository_impl';
import { EN_SALE, SQ_SALE, type EnSale } from './en_sale';
import { EN_SALE_ITEM, type EnSaleItem } from './en_sale_item';
import { EN_SALE_PAYMENT, type EnSalePayment } from './en_sale_payment';
import { SaleItemMapping } from './sale_item_mapping';
import { SalePaymentMapping } from './sale_payment_mapping';

const changed = Repository.changed;
const { isoDate, isoMinute } = SqlRepositoryBase;

/** `productTotals`' first line as one number: sale key × `LINE_SPAN` + position (a sale has fewer lines). */
const LINE_SPAN = 1_000_000;

/** The owned lists as values (what `update` compares to decide whether to rewrite them). */
const itemsOf = (s: Sale) => s.items?.map((i) => [i.kind, i.refId, i.quantity, i.price, i.discount]);
const paymentsOf = (s: Sale) => s.payments?.map((p) => [p.method, p.amount, p.installments]);

const statusOf = (text: string) => (text === 'draft' || text === 'paid' || text === 'cancelled' ? text : null);

/** The sum of the quantities of the sale in row `t` (primary key of `sale_items`). */
function itemCountExpr(t: EnSale): Field<number> {
  return sql<number>`(SELECT COALESCE(sum(item_count_i.quantity), 0)::int FROM sale_items item_count_i WHERE item_count_i.sale_id = ${t.ID})`;
}

export class SaleRepositoryImpl extends SqlRepositoryBase<Sale, SaleCriteria, number> implements SaleRepository {
  // prettier-ignore
  static readonly QUERY: JsonQuery<Sale, EnSale> = new JsonQueryBuilder<Sale, EnSale>()
    .setAlias('s')
    .setBeanFactory(() => new Sale())
    .setTableFactory((alias) => EN_SALE.as(alias))
    .setOrdering((t, criteria, ctx) => SaleRepositoryImpl.orderingOf(t, criteria, ctx))
    .addI64('id',        (t) => t.ID)
    .addEnm('status',    SALE_STATUSES, (t) => t.STATUS)
    .addI32('total',     (t) => t.TOTAL)
    .addStr('at',        (t) => isoMinute(t.AT))
    // derived, read-only: the sum of the items' quantities
    .addI32('itemCount', (t) => itemCountExpr(t))
    .lazy((qb) => qb
      .addBeanField    ('unit',         UnitRepositoryImpl.QUERY,         (cq) => cq.child.ID.eq(cq.parent.UNIT_ID),     UnitRepositoryImpl.applyConditions,         (k) => k.addI64('id', (t) => t.UNIT_ID))
      .addBeanField    ('cashRegister', CashRegisterRepositoryImpl.QUERY, (cq) => cq.child.ID.eq(cq.parent.CASH_ID),     CashRegisterRepositoryImpl.applyConditions, (k) => k.addI64('id', (t) => t.CASH_ID))
      .addBeanField    ('seller',       UserRepositoryImpl.QUERY,         (cq) => cq.child.ID.eq(cq.parent.SELLER_ID),   UserRepositoryImpl.applyConditions,         (k) => k.addI64('id', (t) => t.SELLER_ID))
      .addBeanField    ('customer',     CustomerRepositoryImpl.QUERY,     (cq) => cq.child.ID.eq(cq.parent.CUSTOMER_ID), CustomerRepositoryImpl.applyConditions,     (k) => k.addI64('id', (t) => t.CUSTOMER_ID))
      .addBeanListField('items',        SaleItemMapping.QUERY,            (cq) => cq.child.SALE_ID.eq(cq.parent.ID))
      .addBeanListField('payments',     SalePaymentMapping.QUERY,         (cq) => cq.child.SALE_ID.eq(cq.parent.ID)))
    .build();

  /** The provisioned ordering (`SaleOrderBy`), with the key as tie-breaker; none: by key. */
  static orderingOf(t: EnSale, criteria: unknown, ctx?: QueryContext): SortField[] {
    if (!(criteria instanceof SaleCriteria) || !criteria.orderBy) return [t.ID.asc()];
    if (criteria.orderBy === SaleOrderBy.MOST_RECENT_FIRST) return [t.AT.desc(), t.ID.asc()];
    throw new InvalidRequestException(`sales: unknown order: ${criteria.orderBy}`);
  }

  // :: Conditions (also for the mappings that filter a collection of sales: a cash register's)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnSale>): Condition {
    return cq.criteria instanceof SaleCriteria ? SaleRepositoryImpl.conditions(cq.child, cq.criteria, cq.ctx) : noCondition();
  }

  static conditions(t: EnSale, criteria: SaleCriteria | null | undefined, ctx: QueryContext): Condition {
    return new ApplyConditions(t, ctx).apply(criteria);
  }

  // :: SaleRepository

  newProjection(): Sale {
    return SaleRepository.newProjection();
  }

  fetchById(id: number, projection?: Sale | null): Promise<Sale | null> {
    return SaleRepository.fetchById(this, id, projection);
  }

  count(criteria: SaleCriteria): Promise<number> {
    return this.countWhere(SaleRepositoryImpl.QUERY, (t, ctx) => SaleRepositoryImpl.conditions(t, criteria, ctx), undefined, criteria?.projection);
  }

  fetch(criteria: SaleCriteria, offset = 0, limit = 0): Promise<Sale[]> {
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return this.fetchWhere(
      SaleRepositoryImpl.QUERY,
      projection,
      (t, ctx) => SaleRepositoryImpl.conditions(t, criteria, ctx),
      (t, ctx) => SaleRepositoryImpl.orderingOf(t, criteria, ctx),
      offset,
      limit,
    );
  }

  // :: Aggregates (the reports and the dashboard)

  async totalsByDay(criteria: SaleCriteria): Promise<SaleDayTotals[]> {
    const rows = await SaleRepositoryImpl.QUERY.aggregate(
      {
        groupBy: {
          day: { over: (t) => isoDate(t.AT), kind: 'str' },
          unitId: { over: (t) => t.UNIT_ID, kind: 'i64' },
          sellerId: { over: (t) => sql`COALESCE(${t.SELLER_ID}, 0)`, kind: 'i64' },
        },
        measures: { count: Measure.count(), total: Measure.sum('total'), firstSaleId: Measure.min('id') },
        where: (t, q, ctx) => q.where(SaleRepositoryImpl.conditions(t, criteria, ctx)),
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
    const s = EN_SALE.as('payment_sale');
    const rows = await SalePaymentMapping.QUERY.aggregate(
      {
        groupBy: { method: 'method' },
        measures: { amount: Measure.sum('amount') },
        where: (p, q, ctx) => q.join(s, p.SALE_ID.eq(s.ID)).where(SaleRepositoryImpl.conditions(s, criteria, ctx)),
      },
      this.options(),
    );
    return rows.map((row) => ({ method: String(row.method) as SalePaymentTotals['method'], amount: Number(row.amount ?? 0) }));
  }

  async productTotals(criteria: SaleCriteria): Promise<SaleProductTotals[]> {
    const s = EN_SALE.as('item_sale');
    const rows = await SaleItemMapping.QUERY.aggregate(
      {
        groupBy: { unitId: { over: () => s.UNIT_ID, kind: 'i64' }, productId: { over: (i) => i.REF_ID, kind: 'i64' } },
        measures: {
          lines: Measure.count(),
          quantity: Measure.sum('quantity'),
          revenue: Measure.sum((i) => sql`${i.PRICE} * ${i.QUANTITY} - ${i.DISCOUNT}`),
          // the first line in (sale, position) order, as one comparable number
          firstLine: Measure.min((i) => sql`${s.ID}::bigint * ${inline(String(LINE_SPAN))} + ${i.POS}`),
        },
        where: (i, q, ctx) => q.join(s, i.SALE_ID.eq(s.ID)).where(i.KIND.eq('product'), SaleRepositoryImpl.conditions(s, criteria, ctx)),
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

  async insert(sale: Sale): Promise<boolean> {
    sale.id ??= await nextval(this.executor, SQ_SALE);
    const step = insertInto(EN_SALE).set(EN_SALE.ID, sale.id);
    if (sale.unit?.id != null) step.set(EN_SALE.UNIT_ID, sale.unit.id);
    if (sale.cashRegister?.id != null) step.set(EN_SALE.CASH_ID, sale.cashRegister.id);
    if (sale.seller?.id != null) step.set(EN_SALE.SELLER_ID, sale.seller.id);
    if (sale.customer?.id != null) step.set(EN_SALE.CUSTOMER_ID, sale.customer.id);
    if (sale.status != null) step.set(EN_SALE.STATUS, sale.status);
    if (sale.total != null) step.set(EN_SALE.TOTAL, sale.total);
    if (sale.at != null) step.set(EN_SALE.AT, sale.at);
    const inserted = (await this.execute(step)) > 0;
    if (inserted) {
      await this.insertChildren(EN_SALE_ITEM, (t) => t.SALE_ID, sale.id, sale.items, setItem);
      await this.insertChildren(EN_SALE_PAYMENT, (t) => t.SALE_ID, sale.id, sale.payments, setPayment);
    }
    return inserted;
  }

  async update(newBean: Sale, oldBean?: Sale | null, projection?: Sale | null): Promise<boolean> {
    const id = SqlRepositoryBase.requireKey(newBean?.id, 'update of Sale');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    const step = update(EN_SALE).set(EN_SALE.ID, id);
    let hasChanges = false;
    if (changed(newBean, oldBean, projection, (s) => s.unit?.id)) {
      step.set(EN_SALE.UNIT_ID, newBean.unit?.id ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (s) => s.cashRegister?.id)) {
      step.set(EN_SALE.CASH_ID, newBean.cashRegister?.id ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (s) => s.seller?.id)) {
      step.set(EN_SALE.SELLER_ID, newBean.seller?.id ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (s) => s.customer?.id)) {
      step.set(EN_SALE.CUSTOMER_ID, newBean.customer?.id ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (s) => s.status)) {
      step.set(EN_SALE.STATUS, newBean.status ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (s) => s.total)) {
      step.set(EN_SALE.TOTAL, newBean.total ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (s) => s.at)) {
      step.set(EN_SALE.AT, newBean.at ?? null);
      hasChanges = true;
    }
    let updated = hasChanges && (await this.execute(step.where(EN_SALE.ID.eq(id)))) > 0;
    // the owned lists: rewritten when projected and changed
    if (changed(newBean, oldBean, projection, itemsOf)) {
      await this.replaceChildren(EN_SALE_ITEM, (t) => t.SALE_ID, id, newBean.items, setItem);
      updated = true;
    }
    if (changed(newBean, oldBean, projection, paymentsOf)) {
      await this.replaceChildren(EN_SALE_PAYMENT, (t) => t.SALE_ID, id, newBean.payments, setPayment);
      updated = true;
    }
    return updated;
  }

  async delete(criteria: SaleCriteria): Promise<number> {
    // sales go by any of their fields, but not by none: empty criteria would delete every sale
    if (!SqlRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of Sale without any criterion');
    const keys = () => select(EN_SALE.ID).from(EN_SALE).where(SaleRepositoryImpl.conditions(EN_SALE, criteria, this.queryContext()));
    await this.deleteChildrenWhere(EN_SALE_ITEM, (t) => t.SALE_ID, keys());
    await this.deleteChildrenWhere(EN_SALE_PAYMENT, (t) => t.SALE_ID, keys());
    return this.execute(deleteFrom(EN_SALE).where(SaleRepositoryImpl.conditions(EN_SALE, criteria, this.queryContext())));
  }
}

/** An item's columns. */
function setItem(step: ColumnSetter, t: EnSaleItem, item: SaleItem): void {
  step
    .set(t.KIND, item.kind ?? null)
    .set(t.REF_ID, item.refId ?? null)
    .set(t.QUANTITY, item.quantity ?? null)
    .set(t.PRICE, item.price ?? null)
    .set(t.DISCOUNT, item.discount ?? 0);
}

/** A payment's columns. */
function setPayment(step: ColumnSetter, t: EnSalePayment, payment: SalePayment): void {
  step
    .set(t.METHOD, payment.method ?? null)
    .set(t.AMOUNT, payment.amount ?? null)
    .set(t.INSTALLMENTS, payment.installments ?? 1);
}

/** The sales' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(
    readonly t: EnSale,
    readonly ctx: QueryContext,
  ) {}

  apply(criteria: SaleCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    const t = this.t;
    return CriterionTranslator.and([
      CriterionTranslator.translate(t.ID, criteria.saleId()),
      CriterionTranslator.translate(t.UNIT_ID, criteria.unitId()),
      CriterionTranslator.translate(t.CASH_ID, criteria.cashId()),
      CriterionTranslator.translate(t.SELLER_ID, criteria.sellerId()),
      CriterionTranslator.translate(t.CUSTOMER_ID, criteria.customerId()),
      CriterionTranslator.translate(t.STATUS, criteria.status()),
      CriterionTranslator.translate(t.AT, criteria.at()),
      this.withItem(criteria),
      this.withPayment(criteria),
      CriterionTranslator.anyOf(criteria.anyOf() as SaleCriteria[], (group) => this.apply(group)),
    ]);
  }

  /** An item of the product (index `sale_items_ref`). */
  private withItem(criteria: SaleCriteria): Condition | null {
    const i = EN_SALE_ITEM.as('item_of_sale');
    const onProduct = CriterionTranslator.translate(i.REF_ID, criteria.productId());
    return onProduct === null ? null : exists(selectOne().from(i).where(i.SALE_ID.eq(this.t.ID), i.KIND.eq('product'), onProduct));
  }

  /** A payment of the method (primary key of `sale_payments`). */
  private withPayment(criteria: SaleCriteria): Condition | null {
    const p = EN_SALE_PAYMENT.as('payment_of_sale');
    const onMethod = CriterionTranslator.translate<string>(p.METHOD, criteria.paymentMethod());
    return onMethod === null ? null : exists(selectOne().from(p).where(p.SALE_ID.eq(this.t.ID), onMethod));
  }
}
