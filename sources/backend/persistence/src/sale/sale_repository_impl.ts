/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The sales over SQL, with their items and payments (child tables, in cascade) and the derived item count.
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
  count,
  condition,
  CriterionTranslator,
  deleteFrom,
  exists,
  inline,
  insertInto,
  JsonQueryBuilder,
  Measure,
  nextval,
  noCondition,
  select,
  selectOne,
  sql,
  update,
  type ColumnSetter,
  type Condition,
  type Field,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type QueryContext,
  type SortField,
} from 'wdc-persistence-sql';
import { containsFolded, foldedWords } from '../base/folded_words';
import { SqlRepositoryBase } from '../base/sql_repository_base';
import { CashRegisterRepositoryImpl } from '../cash_register/cash_register_repository_impl';
import { CustomerRepositoryImpl } from '../customer/customer_repository_impl';
import { EN_CUSTOMER } from '../customer/en_customer';
import { EN_PRODUCT } from '../product/en_product';
import { UnitRepositoryImpl } from '../unit/unit_repository_impl';
import { EN_USER } from '../user/en_user';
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

/**
 * The top category of a product's category (`roots`), as one expression: `CASE category WHEN … THEN … END` with the
 * keys inline (tens of categories); `NULL` for a category `roots` does not have.
 */
function rootOf(category: Field<unknown>, roots: ReadonlyMap<number, number>): Field<unknown> {
  if (roots.size === 0) return inline('NULL::bigint');
  const whens = [...roots].map(([id, root]) => `WHEN ${Math.trunc(id)} THEN ${Math.trunc(root)}`).join(' ');
  return sql`(CASE ${category} ${inline(whens)} END)::bigint`;
}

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
      .where(SaleRepositoryImpl.conditions(t, criteria, this.queryContext()))
      .groupBy(day, t.UNIT_ID, seller)
      .orderBy(day.asc(), t.UNIT_ID.asc(), seller.asc())
      .fetch(this.executor);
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
        where: (p, q, ctx) => q.join(s, p.SALE_ID.eq(s.ID)).where(SaleRepositoryImpl.conditions(s, criteria, ctx)),
      },
      this.options(),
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
      .where(i.KIND.eq('product'), SaleRepositoryImpl.conditions(t, criteria, this.queryContext()))
      .groupBy(t.UNIT_ID, i.REF_ID)
      .orderBy(t.UNIT_ID.asc(), firstSale.asc(), firstPosition.asc())
      .fetch(this.executor);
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
        where: (i, q, ctx) =>
          q
            .join(s, i.SALE_ID.eq(s.ID))
            .join(p, p.ID.eq(i.REF_ID))
            .where(i.KIND.eq('product'), SaleRepositoryImpl.conditions(s, criteria, ctx)),
        orderBy: [{ by: 'revenue', desc: true }, { by: 'categoryId' }],
      },
      this.options(),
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
        where: (i, q, ctx) =>
          q
            .join(s, i.SALE_ID.eq(s.ID))
            .join(p, p.ID.eq(i.REF_ID))
            .where(i.KIND.eq('product'), SaleRepositoryImpl.conditions(s, criteria, ctx)),
        orderBy: [{ by: 'revenue', desc: true }, { by: 'productId' }],
        limit: perCategory,
        per: ['categoryId'],
      },
      this.options(),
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
      this.search(criteria),
      CriterionTranslator.anyOf(criteria.anyOf() as SaleCriteria[], (group) => this.apply(group)),
    ]);
  }

  /**
   * Each word in the sale's number (a substring of it), the customer's or the seller's name (folded patterns: the
   * trigram indexes of migration 5 on those names).
   */
  private search(criteria: SaleCriteria): Condition | null {
    const { t, ctx } = this;
    return foldedWords(criteria.search(), (word) => {
      const c = EN_CUSTOMER.as(ctx.alias('scu'));
      const u = EN_USER.as(ctx.alias('sus'));
      return [
        condition`strpos(${t.ID}::text, ${word}) > 0`,
        exists(selectOne().from(c).where(c.ID.eq(t.CUSTOMER_ID), containsFolded(c.NAME, word))),
        exists(selectOne().from(u).where(u.ID.eq(t.SELLER_ID), containsFolded(u.NAME, word))),
      ];
    });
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
