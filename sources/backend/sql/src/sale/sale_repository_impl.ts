/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The sales over SQL, with their items and payments (child tables, in cascade) and the derived item count.
 */
import {
  Sale,
  SaleCriteria,
  SaleOrderBy,
  SaleRepository,
  type SaleDayTotals,
  type SaleItem,
  type SalePayment,
  type SalePaymentTotals,
  type SaleProductTotals,
} from 'petshop-backend-domain';
import { InvalidRequestException, Repository, RowCap } from 'wdc-framework-domain';
import {
  CriterionTranslator,
  deleteFrom,
  exists,
  insertInto,
  JsonQueryBuilder,
  nextval,
  noCondition,
  select,
  selectOne,
  sql,
  update,
  type Condition,
  type Field,
  type Insert,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type SortField,
} from 'wdc-framework-sql';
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

/** The owned lists as values (what `update` compares to decide whether to rewrite them). */
const itemsOf = (s: Sale) => s.items?.map((i) => [i.kind, i.refId, i.quantity, i.price, i.discount]);
const paymentsOf = (s: Sale) => s.payments?.map((p) => [p.method, p.amount, p.installments]);

const statusOf = (text: string) => (text === 'draft' || text === 'paid' || text === 'cancelled' ? text : null);

/** The sum of the quantities of the sale in row `t` (primary key of `sale_items`). */
function itemCountExpr(t: EnSale): Field<number> {
  return sql<number>`(SELECT COALESCE(sum(item_count_i.quantity), 0)::int FROM sale_items item_count_i WHERE item_count_i.sale_id = ${t.ID})`;
}

export class SaleRepositoryImpl extends SqlRepositoryBase<Sale, SaleCriteria, number> implements SaleRepository {
  static readonly QUERY: JsonQuery<Sale, EnSale> = new JsonQueryBuilder<Sale, EnSale>()
    .setAlias('s')
    .setBeanFactory(() => new Sale())
    .setTableFactory((alias) => EN_SALE.as(alias))
    .setOrdering((t, criteria) => SaleRepositoryImpl.orderingOf(t, criteria))
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (t) => t.ID,
    )
    .addEnm(
      'status',
      (b) => b.status,
      (b, v) => (b.status = v),
      'draft',
      statusOf,
      (t) => t.STATUS,
    )
    .addI32(
      'total',
      (b) => b.total,
      (b, v) => (b.total = v),
      (t) => t.TOTAL,
    )
    .addStr(
      'at',
      (b) => b.at,
      (b, v) => (b.at = v),
      (t) => isoMinute(t.AT),
    )
    // derived, read-only: the sum of the items' quantities
    .addI32(
      'itemCount',
      (b) => b.itemCount,
      (b, v) => (b.itemCount = v),
      (t) => itemCountExpr(t),
    )
    .lazy((qb) => {
      qb.addBeanField(
        'unit',
        (b) => b.unit,
        (b, v) => (b.unit = v),
        UnitRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().UNIT_ID), UnitRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.UNIT_ID),
      );
      qb.addBeanField(
        'cashRegister',
        (b) => b.cashRegister,
        (b, v) => (b.cashRegister = v),
        CashRegisterRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().CASH_ID), CashRegisterRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.CASH_ID),
      );
      qb.addBeanField(
        'seller',
        (b) => b.seller,
        (b, v) => (b.seller = v),
        UserRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().SELLER_ID), UserRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.SELLER_ID),
      );
      qb.addBeanField(
        'customer',
        (b) => b.customer,
        (b, v) => (b.customer = v),
        CustomerRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().CUSTOMER_ID), CustomerRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.CUSTOMER_ID),
      );
      qb.addBeanListField(
        'items',
        (b) => b.items,
        (b, v) => (b.items = v),
        SaleItemMapping.QUERY,
        (cq) => cq.where(cq.getChildTable().SALE_ID.eq(cq.getSuperTable().ID)),
      );
      qb.addBeanListField(
        'payments',
        (b) => b.payments,
        (b, v) => (b.payments = v),
        SalePaymentMapping.QUERY,
        (cq) => cq.where(cq.getChildTable().SALE_ID.eq(cq.getSuperTable().ID)),
      );
    })
    .build();

  /** The provisioned ordering (`SaleOrderBy`), with the key as tie-breaker; none: by key. */
  static orderingOf(t: EnSale, criteria: unknown): SortField[] {
    if (!(criteria instanceof SaleCriteria) || !criteria.orderBy) return [t.ID.asc()];
    if (criteria.orderBy === SaleOrderBy.MOST_RECENT_FIRST) return [t.AT.desc(), t.ID.asc()];
    throw new InvalidRequestException(`sales: unknown order: ${criteria.orderBy}`);
  }

  // :: Conditions (also for the mappings that filter a collection of sales: a cash register's)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnSale>): Condition {
    return cq.criteria instanceof SaleCriteria ? SaleRepositoryImpl.conditions(cq.getChildTable(), cq.criteria) : noCondition();
  }

  static conditions(t: EnSale, criteria: SaleCriteria | null | undefined): Condition {
    return new ApplyConditions(t).apply(criteria);
  }

  // :: SaleRepository

  newProjection(): Sale {
    return SaleRepository.newProjection();
  }

  fetchById(id: number, projection?: Sale | null): Promise<Sale | null> {
    return SaleRepository.fetchById(this, id, projection);
  }

  count(criteria: SaleCriteria): Promise<number> {
    return this.countWhere(EN_SALE, (t) => SaleRepositoryImpl.conditions(t, criteria));
  }

  async fetch(criteria: SaleCriteria, offset = 0, limit = 0): Promise<Sale[]> {
    const queryLimit = RowCap.queryLimit(offset, limit);
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    const rows = await this.fetchBeans(SaleRepositoryImpl.QUERY, projection, (t, q) =>
      this.slice(
        t,
        q,
        (x) => x.ID,
        (x) => SaleRepositoryImpl.conditions(x, criteria),
        (x) => SaleRepositoryImpl.orderingOf(x, criteria),
        offset,
        queryLimit,
      ),
    );
    return RowCap.fetched(limit, rows);
  }

  // :: Aggregates (the reports and the dashboard)

  async totalsByDay(criteria: SaleCriteria): Promise<SaleDayTotals[]> {
    const t = EN_SALE.as('s');
    const rows = await this.aggregate(
      () =>
        select(
          isoDate(t.AT).as('day'),
          t.UNIT_ID,
          sql`COALESCE(${t.SELLER_ID}, 0)`.as('seller_id'),
          sql`count(*)`.as('count'),
          sql`COALESCE(sum(${t.TOTAL}), 0)`.as('total'),
          sql`min(${t.ID})`.as('first_sale_id'),
        )
          .from(t)
          .where(SaleRepositoryImpl.conditions(t, criteria)),
      [1, 2, 3],
      ['1', '2', '3'],
    );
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
    const t = EN_SALE.as('s');
    const p = EN_SALE_PAYMENT.as('p');
    const rows = await this.aggregate(
      () =>
        select(p.METHOD, sql`COALESCE(sum(${p.AMOUNT}), 0)`.as('amount'))
          .from(p, t)
          .where(p.SALE_ID.eq(t.ID), SaleRepositoryImpl.conditions(t, criteria)),
      [1],
      ['1'],
    );
    return rows.map((row) => ({ method: String(row['method']) as SalePaymentTotals['method'], amount: Number(row['amount']) }));
  }

  async productTotals(criteria: SaleCriteria): Promise<SaleProductTotals[]> {
    const t = EN_SALE.as('s');
    const i = EN_SALE_ITEM.as('i');
    const rows = await this.aggregate(
      () =>
        select(
          t.UNIT_ID,
          i.REF_ID,
          sql`count(*)`.as('lines'),
          sql`COALESCE(sum(${i.QUANTITY}), 0)`.as('quantity'),
          sql`COALESCE(sum(${i.PRICE} * ${i.QUANTITY} - ${i.DISCOUNT}), 0)`.as('revenue'),
          sql`min(${t.ID})`.as('first_sale_id'),
          sql`(array_agg(${i.POS} ORDER BY ${t.ID}, ${i.POS}))[1]`.as('first_position'),
        )
          .from(i, t)
          .where(i.SALE_ID.eq(t.ID), i.KIND.eq('product'), SaleRepositoryImpl.conditions(t, criteria)),
      [1, 2],
      ['1', '6', '7'],
    );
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
    const inserted = (await this.execute(() => step)) > 0;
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
    let updated = hasChanges && (await this.execute(() => step.where(EN_SALE.ID.eq(id)))) > 0;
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
    const keys = () => select(EN_SALE.ID).from(EN_SALE).where(SaleRepositoryImpl.conditions(EN_SALE, criteria));
    await this.deleteChildrenWhere(EN_SALE_ITEM, (t) => t.SALE_ID, keys);
    await this.deleteChildrenWhere(EN_SALE_PAYMENT, (t) => t.SALE_ID, keys);
    return this.execute(() => deleteFrom(EN_SALE).where(SaleRepositoryImpl.conditions(EN_SALE, criteria)));
  }
}

/** An item's columns. */
function setItem(step: Insert, t: EnSaleItem, item: SaleItem): void {
  step
    .set(t.KIND, item.kind ?? null)
    .set(t.REF_ID, item.refId ?? null)
    .set(t.QUANTITY, item.quantity ?? null)
    .set(t.PRICE, item.price ?? null)
    .set(t.DISCOUNT, item.discount ?? 0);
}

/** A payment's columns. */
function setPayment(step: Insert, t: EnSalePayment, payment: SalePayment): void {
  step
    .set(t.METHOD, payment.method ?? null)
    .set(t.AMOUNT, payment.amount ?? null)
    .set(t.INSTALLMENTS, payment.installments ?? 1);
}

/** The sales' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(readonly t: EnSale) {}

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
