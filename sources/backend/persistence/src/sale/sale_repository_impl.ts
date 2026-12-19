/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The sales over SQL, with their items and payments (child tables, in cascade) and the derived item count (`sale_sql.ts`);
 * the criteria's conditions in `sale_conditions.ts`, the aggregates of the reports and the dashboard in
 * `sale_aggregates.ts`.
 */
import {
  SALE_STATUSES,
  Sale,
  SaleCriteria,
  SaleOrderBy,
  SaleRepository,
  type SaleCategoryProductTotals,
  type SaleCategoryTotals,
  type SaleDayTotals,
  type SaleItem,
  type SalePayment,
  type SalePaymentTotals,
  type SaleProductTotals,
} from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-persistence-domain';
import {
  deleteFrom,
  insertInto,
  JsonQueryBuilder,
  nextval,
  noCondition,
  select,
  update,
  type ColumnSetter,
  type Condition,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type QueryContext,
  type SortField,
} from 'wdc-persistence-sql';
import { SqlRepositoryBase } from '../base/sql_repository_base';
import { CashRegisterRepositoryImpl } from '../cash_register/cash_register_repository_impl';
import { CustomerRepositoryImpl } from '../customer/customer_repository_impl';
import { UnitRepositoryImpl } from '../unit/unit_repository_impl';
import { UserRepositoryImpl } from '../user/user_repository_impl';
import { EN_SALE, SQ_SALE, type EnSale } from './en_sale';
import { EN_SALE_ITEM, type EnSaleItem } from './en_sale_item';
import { EN_SALE_PAYMENT, type EnSalePayment } from './en_sale_payment';
import { SaleAggregates } from './sale_aggregates';
import { SaleConditions } from './sale_conditions';
import { SaleItemMapping } from './sale_item_mapping';
import { SalePaymentMapping } from './sale_payment_mapping';
import { itemCountExpr } from './sale_sql';

const changed = Repository.changed;
const { isoMinute } = SqlRepositoryBase;

/** The owned lists as values (what `update` compares to decide whether to rewrite them). */
const itemsOf = (s: Sale) => s.items?.map((i) => [i.kind, i.refId, i.quantity, i.price, i.discount]);
const paymentsOf = (s: Sale) => s.payments?.map((p) => [p.method, p.amount, p.installments]);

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
      .addBeanField    ('unit',         UnitRepositoryImpl,         (cq) => cq.child.ID.eq(cq.parent.UNIT_ID),     (k) => k.addI64('id', (t) => t.UNIT_ID))
      .addBeanField    ('cashRegister', CashRegisterRepositoryImpl, (cq) => cq.child.ID.eq(cq.parent.CASH_ID),     (k) => k.addI64('id', (t) => t.CASH_ID))
      .addBeanField    ('seller',       UserRepositoryImpl,         (cq) => cq.child.ID.eq(cq.parent.SELLER_ID),   (k) => k.addI64('id', (t) => t.SELLER_ID))
      .addBeanField    ('customer',     CustomerRepositoryImpl,     (cq) => cq.child.ID.eq(cq.parent.CUSTOMER_ID), (k) => k.addI64('id', (t) => t.CUSTOMER_ID))
      .addBeanListField('items',        SaleItemMapping,            (cq) => cq.child.SALE_ID.eq(cq.parent.ID))
      .addBeanListField('payments',     SalePaymentMapping,         (cq) => cq.child.SALE_ID.eq(cq.parent.ID)))
    .build();

  /** The provisioned ordering (`SaleOrderBy`), with the key as tie-breaker; none: by key. */
  static orderingOf(t: EnSale, criteria: unknown, _ctx?: QueryContext): SortField[] {
    if (!(criteria instanceof SaleCriteria) || !criteria.orderBy) return [t.ID.asc()];
    if (criteria.orderBy === SaleOrderBy.MOST_RECENT_FIRST) return [t.AT.desc(), t.ID.asc()];
    throw new InvalidRequestException(`sales: unknown order: ${criteria.orderBy}`);
  }

  // :: Conditions (also for the mappings that filter a collection of sales: a cash register's)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnSale>): Condition {
    return cq.criteria instanceof SaleCriteria ? SaleRepositoryImpl.conditions(cq.child, cq.criteria, cq.ctx) : noCondition();
  }

  static conditions(t: EnSale, criteria: SaleCriteria | null | undefined, ctx: QueryContext): Condition {
    return new SaleConditions(t, ctx).apply(criteria);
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

  // :: Aggregates (the reports and the dashboard: `sale_aggregates.ts`)

  totalsByDay(criteria: SaleCriteria): Promise<SaleDayTotals[]> {
    return new SaleAggregates(this.reading()).totalsByDay(criteria);
  }

  paymentTotals(criteria: SaleCriteria): Promise<SalePaymentTotals[]> {
    return new SaleAggregates(this.reading()).paymentTotals(criteria);
  }

  productTotals(criteria: SaleCriteria): Promise<SaleProductTotals[]> {
    return new SaleAggregates(this.reading()).productTotals(criteria);
  }

  categoryTotals(criteria: SaleCriteria, roots: ReadonlyMap<number, number>): Promise<SaleCategoryTotals[]> {
    return new SaleAggregates(this.reading()).categoryTotals(criteria, roots);
  }

  topProductsByCategory(criteria: SaleCriteria, roots: ReadonlyMap<number, number>, perCategory: number): Promise<SaleCategoryProductTotals[]> {
    return new SaleAggregates(this.reading()).topProductsByCategory(criteria, roots, perCategory);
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
    // the customer's activity days; the sale's facts
    if (inserted && sale.customer?.id != null) await this.changed('customers', [sale.customer.id]);
    if (inserted) await this.changed('sales', [sale.id]);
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
    // the activity days of the sale's customer (read before: it may change) and of the new one
    const fields: ((s: Sale) => unknown)[] = [(s) => s.customer?.id, (s) => s.status, (s) => s.at];
    if (fields.some((field) => changed(newBean, oldBean, projection, field))) {
      await this.changedOf('customers', select(EN_SALE.CUSTOMER_ID).from(EN_SALE).where(EN_SALE.ID.eq(id)));
      if (newBean.customer?.id != null) await this.changed('customers', [newBean.customer.id]);
    }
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
    // the sale's facts
    if (updated) await this.changed('sales', [id]);
    return updated;
  }

  async delete(criteria: SaleCriteria): Promise<number> {
    // sales go by any of their fields, but not by none: empty criteria would delete every sale
    if (!SqlRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of Sale without any criterion');
    const keys = () =>
      select(EN_SALE.ID)
        .from(EN_SALE)
        .where(SaleRepositoryImpl.conditions(EN_SALE, criteria, this.queryContext()));
    // the activity days of the sales' customers, and the facts the search side deletes, read before they go
    await this.changedOf('customers', select(EN_SALE.CUSTOMER_ID).from(EN_SALE).where(EN_SALE.ID.in(keys())));
    await this.changedOf('sales', keys());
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
