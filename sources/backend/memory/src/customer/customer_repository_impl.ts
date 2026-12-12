/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The customers in memory, with their phones (child table, in cascade) and the derived situation and pet count.
 */
import {
  CUSTOMER_SITUATION_VALUES,
  Customer,
  CustomerCriteria,
  CustomerRepository,
  customerOrderTerms,
  customerSituationDay,
  type CustomerPhone,
  type SituationCriterion,
} from 'petshop-backend-domain';
import type { CustomerSituation } from 'petshop-shared-api';
import { InvalidRequestException, Repository, type Counted, type Criterion } from 'wdc-persistence-domain';
import { MemoryCriterionTranslator, MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type MemoryQueryContext, type SortKey } from 'wdc-persistence-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { PetRepositoryImpl } from '../pet/pet_repository_impl';
import type { StoredRow } from '../tables';
import { UnitRepositoryImpl } from '../unit/unit_repository_impl';
import { CustomerPhoneMapping } from './customer_phone_mapping';
import { petCountOf, situationIn } from './customer_situation_memory';

type CustomerRow = StoredRow<'customers'>;
const changed = Repository.changed;

/** The phones as values (what `update` compares to decide whether to rewrite them). */
const phonesOf = (c: Customer) => c.phones?.map((p) => p.phone);
const phoneRow = (phone: CustomerPhone) => ({ phone: phone.phone ?? null });

export class CustomerRepositoryImpl extends MemoryRepositoryBase<Customer, CustomerCriteria, number> implements CustomerRepository {
  // prettier-ignore
  static readonly QUERY: MemoryQuery<Customer, CustomerRow> = new MemoryQueryBuilder<Customer, CustomerRow>()
    .setBeanFactory(() => new Customer())
    .setTable((ctx) => ctx.ambient.db.tables.customers)
    .setOrdering((criteria, ctx) => CustomerRepositoryImpl.orderingOf(criteria, ctx))
    .setProjectionCheck((projection) => CustomerRepositoryImpl.checkProjection(projection))
    .addI64('id',        (r) => r.id)
    .addStr('name',      (r) => r.name)
    .addStr('cpf',       (r) => r.cpf)
    .addStr('email',     (r) => r.email)
    .addStr('cep',       (r) => r.cep)
    .addStr('address',   (r) => r.address)
    .addBit('marketing', (r) => r.marketing)
    .addI32('balance',   (r) => r.balance)
    .addStr('createdAt', (r) => r.createdAt)
    // derived, read-only: the pet count and the situation on the reference day (the request's scope)
    .addI32('petCount',  (r, ctx) => petCountOf(r, ctx))
    .addEnm('situation', CUSTOMER_SITUATION_VALUES, (r, ctx) => situationIn(ctx.ambient.db, ctx.ambient.day)(r))
    .lazy((qb) => qb
      .addBeanField    ('unit',       UnitRepositoryImpl,     { parent: (r) => r.unitId,     child: (r) => r.id            }, (k) => k.addI64('id', (r) => r.unitId))
      .addBeanField    ('referredBy', CustomerRepositoryImpl, { parent: (r) => r.referredBy, child: (r) => r.id            }, (k) => k.addI64('id', (r) => r.referredBy))
      .addBeanListField('phones',     CustomerPhoneMapping,   { parent: (r) => r.id,         child: (r) => r['customerId'] })
      .addBeanListField('pets',       PetRepositoryImpl,      { parent: (r) => r.id,         child: (r) => r.customerId    }))
    .lazy((qb) => CustomerRepositoryImpl.applyConditions(qb))
    .build();

  /** What a query that starts from the customers must not be asked for (see the SQL repository). */
  static checkProjection(projection: Customer): void {
    for (const pet of projection.pets ?? []) {
      if ((pet?.customer?.pets?.length ?? 0) > 0) throw new InvalidRequestException("The pets of a customer do not bring the customer's pets again");
    }
  }

  /** The requested ordering (`CUSTOMER_ORDER_FIELDS` terms), with the key as tie-breaker; none: by key. */
  static orderingOf(criteria: unknown, ctx: MemoryQueryContext): SortKey<CustomerRow>[] {
    if (!(criteria instanceof CustomerCriteria) || !criteria.orderBy) return [MemoryOrder.asc((r) => r.id)];
    const keys = customerOrderTerms(criteria.orderBy).map(({ field, desc }) => {
      const get =
        field === 'situation'
          ? situationIn(ctx.ambient.db, customerSituationDay(criteria.situationDay))
          : field === 'balance'
            ? (r: CustomerRow) => r.balance
            : field === 'createdAt'
              ? (r: CustomerRow) => r.createdAt
              : (r: CustomerRow) => r.id;
      return desc ? MemoryOrder.desc(get) : MemoryOrder.asc(get);
    });
    return [...keys, MemoryOrder.asc((r) => r.id)];
  }

  // :: Conditions (the criteria's fields over the row; a collection of customers filters with these too)

  static applyConditions(qb: MemoryQueryBuilder<Customer, CustomerRow>): void {
    qb.addKeyCriterion('customerId', (r) => r.id)
      .addCriterion('unitId', (r) => r.unitId)
      .addCriterion('cpf', (r) => r.cpf)
      .addCriterion('name', (r) => r.name)
      .addCriterion('email', (r) => r.email)
      .addCriterion('referredBy', (r) => r.referredBy)
      .addCriterion('createdAt', (r) => r.createdAt)
      .addCriterion('balance', (r) => r.balance)
      .addCriterion('marketing', (r) => r.marketing)
      // the situation on the criterion's reference day (derived, not a column)
      .addCriterionCondition('situation', (criterion: Criterion<unknown, unknown>, ctx) => {
        const day = (criterion as SituationCriterion<unknown>).day();
        const onValue = MemoryCriterionTranslator.translate(
          (item: { value: CustomerSituation }) => item.value,
          criterion as Criterion<unknown, CustomerSituation>,
        );
        if (!onValue) return null;
        const situationOf = situationIn(ctx.ambient.db, day);
        return (r) => onValue({ value: situationOf(r) });
      });
  }

  // :: CustomerRepository

  newProjection(): Customer {
    return CustomerRepository.newProjection();
  }

  fetchById(id: number, projection?: Customer | null): Promise<Customer | null> {
    return CustomerRepository.fetchById(this, id, projection);
  }

  async count(criteria: CustomerCriteria): Promise<number> {
    return CustomerRepositoryImpl.QUERY.count(criteria, { projection: criteria?.projection, ...this.options(criteria?.situationDay) });
  }

  async fetch(criteria: CustomerCriteria, offset = 0, limit = 0): Promise<Customer[]> {
    const projection = MemoryRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return CustomerRepositoryImpl.QUERY.fetch(criteria, projection, { offset, limit, ...this.options(criteria?.situationDay) });
  }

  /** The page and the total in one pass over the rows (the customers list). */
  override async fetchAndCount(criteria: CustomerCriteria, offset = 0, limit = 0): Promise<Counted<Customer>> {
    const projection = MemoryRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return CustomerRepositoryImpl.QUERY.fetchAndCount(criteria, projection, { offset, limit, ...this.options(criteria?.situationDay) });
  }

  async insert(customer: Customer): Promise<boolean> {
    const table = this.db.tables.customers;
    customer.id ??= table.nextId();
    table.insert({
      id: customer.id,
      name: customer.name ?? '',
      cpf: customer.cpf ?? '',
      email: customer.email ?? '',
      cep: customer.cep ?? '',
      address: customer.address ?? '',
      referredBy: customer.referredBy?.id ?? null,
      marketing: customer.marketing ?? false,
      balance: customer.balance ?? 0,
      createdAt: customer.createdAt ?? '',
      unitId: customer.unit?.id ?? (null as unknown as number),
    });
    this.insertChildren(this.db.child('customer_phones'), 'customerId', customer.id, customer.phones, phoneRow);
    return true;
  }

  async update(newBean: Customer, oldBean?: Customer | null, projection?: Customer | null): Promise<boolean> {
    const id = MemoryRepositoryBase.requireKey(newBean?.id, 'update of Customer');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    if (!this.db.tables.customers.has(id)) return false;
    const changes: Partial<CustomerRow> = {};
    if (changed(newBean, oldBean, projection, (c) => c.name)) changes.name = newBean.name ?? '';
    if (changed(newBean, oldBean, projection, (c) => c.cpf)) changes.cpf = newBean.cpf ?? '';
    if (changed(newBean, oldBean, projection, (c) => c.email)) changes.email = newBean.email ?? '';
    if (changed(newBean, oldBean, projection, (c) => c.cep)) changes.cep = newBean.cep ?? '';
    if (changed(newBean, oldBean, projection, (c) => c.address)) changes.address = newBean.address ?? '';
    if (changed(newBean, oldBean, projection, (c) => c.referredBy?.id)) changes.referredBy = newBean.referredBy?.id ?? null;
    if (changed(newBean, oldBean, projection, (c) => c.marketing)) changes.marketing = newBean.marketing ?? false;
    if (changed(newBean, oldBean, projection, (c) => c.balance)) changes.balance = newBean.balance ?? 0;
    if (changed(newBean, oldBean, projection, (c) => c.createdAt)) changes.createdAt = newBean.createdAt ?? '';
    if (changed(newBean, oldBean, projection, (c) => c.unit?.id)) changes.unitId = newBean.unit?.id as number;
    let updated = Object.keys(changes).length > 0 && this.db.tables.customers.patch(id, changes);
    // the phones: rewritten when projected and changed
    if (changed(newBean, oldBean, projection, phonesOf)) {
      this.replaceChildren(this.db.child('customer_phones'), 'customerId', id, newBean.phones, phoneRow);
      updated = true;
    }
    return updated;
  }

  async delete(criteria: CustomerCriteria): Promise<number> {
    // customers go by any of their fields, but not by none: empty criteria would delete every customer
    if (!MemoryRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of Customer without any criterion');
    const ids = CustomerRepositoryImpl.QUERY.rows(criteria, null, this.options(criteria.situationDay)).map((r) => r.id);
    this.deleteChildren(this.db.child('customer_phones'), 'customerId', ids);
    for (const id of ids) this.db.tables.customers.delete(id);
    return ids.length;
  }
}
