/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The suppliers over SQL, with their contacts (child table, in cascade) and the derived product and open order counts.
 */
import { Supplier, SupplierCriteria, SupplierRepository, type SupplierContact } from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-persistence-domain';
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
  update,
  type ColumnSetter,
  type Condition,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type QueryContext,
  type SortField,
} from 'wdc-persistence-sql';
import { containsFolded, foldedWords } from '../base/folded_words';
import { SqlRepositoryBase } from '../base/sql_repository_base';
import { ProductRepositoryImpl } from '../product/product_repository_impl';
import { PurchaseOrderRepositoryImpl } from '../purchase_order/purchase_order_repository_impl';
import { EN_SUPPLIER, SQ_SUPPLIER, type EnSupplier } from './en_supplier';
import { EN_SUPPLIER_CONTACT, type EnSupplierContact } from './en_supplier_contact';
import { SupplierContactMapping } from './supplier_contact_mapping';
import { openOrderCountExpr, productCountExpr } from './supplier_counts_sql';

const changed = Repository.changed;

/** The contacts as values (what `update` compares to decide whether to rewrite them). */
const contactsOf = (s: Supplier) => s.contacts?.map((c) => [c.name, c.phone, c.email]);

export class SupplierRepositoryImpl extends SqlRepositoryBase<Supplier, SupplierCriteria, number> implements SupplierRepository {
  // prettier-ignore
  static readonly QUERY: JsonQuery<Supplier, EnSupplier> = new JsonQueryBuilder<Supplier, EnSupplier>()
    .setAlias('sp')
    .setBeanFactory(() => new Supplier())
    .setTableFactory((alias) => EN_SUPPLIER.as(alias))
    .setOrdering((t, criteria, ctx) => SupplierRepositoryImpl.orderingOf(t, criteria, ctx))
    .setProjectionCheck((projection) => SupplierRepositoryImpl.checkProjection(projection))
    .addI64('id',             (t) => t.ID)
    .addStr('name',           (t) => t.NAME)
    .addStr('cnpj',           (t) => t.CNPJ)
    .addI32('leadDays',       (t) => t.LEAD_DAYS)
    // derived, read-only: the product count and the open (not received) order count
    .addI32('productCount',   (t) => productCountExpr(t))
    .addI32('openOrderCount', (t) => openOrderCountExpr(t))
    .lazy((qb) => qb
      .addBeanListField('contacts', SupplierContactMapping,      (cq) => cq.child.SUPPLIER_ID.eq(cq.parent.ID))
      .addBeanListField('products', ProductRepositoryImpl,       (cq) => cq.child.SUPPLIER_ID.eq(cq.parent.ID))
      .addBeanListField('orders',   PurchaseOrderRepositoryImpl, (cq) => cq.child.SUPPLIER_ID.eq(cq.parent.ID)))
    .build();

  /**
   * What a query that starts from the suppliers must not be asked for: the orders (or products) of a supplier with
   * the supplier's orders (products) again (an order's supplier is the way back of the supplier's orders).
   */
  static checkProjection(projection: Supplier): void {
    for (const order of projection.orders ?? []) {
      if ((order?.supplier?.orders?.length ?? 0) > 0) throw new InvalidRequestException("The orders of a supplier do not bring the supplier's orders again");
    }
    for (const product of projection.products ?? []) {
      if ((product?.supplier?.products?.length ?? 0) > 0)
        throw new InvalidRequestException("The products of a supplier do not bring the supplier's products again");
    }
  }

  /** No ordering provisioned: by key. */
  static orderingOf(t: EnSupplier, criteria: unknown, _ctx?: QueryContext): SortField[] {
    if (criteria instanceof SupplierCriteria && criteria.orderBy) throw new InvalidRequestException(`suppliers: unknown order: ${criteria.orderBy}`);
    return [t.ID.asc()];
  }

  // :: Conditions (also for the mappings that filter a collection of suppliers)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnSupplier>): Condition {
    return cq.criteria instanceof SupplierCriteria ? SupplierRepositoryImpl.conditions(cq.child, cq.criteria, cq.ctx) : noCondition();
  }

  static conditions(t: EnSupplier, criteria: SupplierCriteria | null | undefined, ctx: QueryContext): Condition {
    return new ApplyConditions(t, ctx).apply(criteria);
  }

  // :: SupplierRepository

  newProjection(): Supplier {
    return SupplierRepository.newProjection();
  }

  fetchById(id: number, projection?: Supplier | null): Promise<Supplier | null> {
    return SupplierRepository.fetchById(this, id, projection);
  }

  count(criteria: SupplierCriteria): Promise<number> {
    return this.countWhere(SupplierRepositoryImpl.QUERY, (t, ctx) => SupplierRepositoryImpl.conditions(t, criteria, ctx), undefined, criteria?.projection);
  }

  fetch(criteria: SupplierCriteria, offset = 0, limit = 0): Promise<Supplier[]> {
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return this.fetchWhere(
      SupplierRepositoryImpl.QUERY,
      projection,
      (t, ctx) => SupplierRepositoryImpl.conditions(t, criteria, ctx),
      (t, ctx) => SupplierRepositoryImpl.orderingOf(t, criteria, ctx),
      offset,
      limit,
    );
  }

  async insert(supplier: Supplier): Promise<boolean> {
    supplier.id ??= await nextval(this.executor, SQ_SUPPLIER);
    const step = insertInto(EN_SUPPLIER).set(EN_SUPPLIER.ID, supplier.id);
    if (supplier.name != null) step.set(EN_SUPPLIER.NAME, supplier.name);
    SqlRepositoryBase.setCollated(step, { sort: EN_SUPPLIER.NAME_SORT }, supplier.name);
    if (supplier.cnpj != null) step.set(EN_SUPPLIER.CNPJ, supplier.cnpj);
    if (supplier.leadDays != null) step.set(EN_SUPPLIER.LEAD_DAYS, supplier.leadDays);
    const inserted = (await this.execute(step)) > 0;
    if (inserted) await this.insertChildren(EN_SUPPLIER_CONTACT, (t) => t.SUPPLIER_ID, supplier.id, supplier.contacts, setContact);
    return inserted;
  }

  async update(newBean: Supplier, oldBean?: Supplier | null, projection?: Supplier | null): Promise<boolean> {
    const id = SqlRepositoryBase.requireKey(newBean?.id, 'update of Supplier');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    const step = update(EN_SUPPLIER).set(EN_SUPPLIER.ID, id);
    let hasChanges = false;
    const renamed = changed(newBean, oldBean, projection, (s) => s.name);
    if (renamed) {
      step.set(EN_SUPPLIER.NAME, newBean.name ?? null);
      SqlRepositoryBase.setCollated(step, { sort: EN_SUPPLIER.NAME_SORT }, newBean.name);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (s) => s.cnpj)) {
      step.set(EN_SUPPLIER.CNPJ, newBean.cnpj ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (s) => s.leadDays)) {
      step.set(EN_SUPPLIER.LEAD_DAYS, newBean.leadDays ?? null);
      hasChanges = true;
    }
    let updated = hasChanges && (await this.execute(step.where(EN_SUPPLIER.ID.eq(id)))) > 0;
    // its products' supplier name (the search side resolves them)
    if (updated && renamed) await this.changed('suppliers', [id]);
    // the contacts: rewritten when projected and changed
    if (changed(newBean, oldBean, projection, contactsOf)) {
      await this.replaceChildren(EN_SUPPLIER_CONTACT, (t) => t.SUPPLIER_ID, id, newBean.contacts, setContact);
      updated = true;
    }
    return updated;
  }

  async delete(criteria: SupplierCriteria): Promise<number> {
    // suppliers go by any of their fields, but not by none: empty criteria would delete every supplier
    if (!SqlRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of Supplier without any criterion');
    const where = () => SupplierRepositoryImpl.conditions(EN_SUPPLIER, criteria, this.queryContext());
    await this.deleteChildrenWhere(EN_SUPPLIER_CONTACT, (t) => t.SUPPLIER_ID, select(EN_SUPPLIER.ID).from(EN_SUPPLIER).where(where()));
    return this.execute(deleteFrom(EN_SUPPLIER).where(where()));
  }
}

/** A contact's columns. */
function setContact(step: ColumnSetter, t: EnSupplierContact, contact: SupplierContact): void {
  step
    .set(t.NAME, contact.name ?? '')
    .set(t.PHONE, contact.phone ?? '')
    .set(t.EMAIL, contact.email ?? '');
}

/** The suppliers' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(
    readonly t: EnSupplier,
    readonly ctx: QueryContext,
  ) {}

  apply(criteria: SupplierCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    const t = this.t;
    return CriterionTranslator.and([
      CriterionTranslator.translate(t.ID, criteria.supplierId()),
      CriterionTranslator.translate(t.NAME, criteria.name()),
      CriterionTranslator.translate(t.CNPJ, criteria.cnpj()),
      this.search(criteria),
      CriterionTranslator.anyOf(criteria.anyOf() as SupplierCriteria[], (group) => this.apply(group)),
    ]);
  }

  /** Each word in the name, the CNPJ or a contact's name (folded patterns: the trigram indexes of migration 5). */
  private search(criteria: SupplierCriteria): Condition | null {
    const t = this.t;
    return foldedWords(criteria.search(), (word) => {
      const c = EN_SUPPLIER_CONTACT.as(this.ctx.alias('sco'));
      return [
        containsFolded(t.NAME, word),
        containsFolded(t.CNPJ, word),
        exists(selectOne().from(c).where(c.SUPPLIER_ID.eq(t.ID), containsFolded(c.NAME, word))),
      ];
    });
  }
}
