/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The customers in memory, with their phones (child table, in cascade) and the derived situation and pet count.
 */
import {
  Customer,
  CustomerCriteria,
  CustomerRepository,
  customerOrderTerms,
  customerSituationDay,
  type CustomerPhone,
  type SituationCriterion,
} from 'petshop-backend-domain';
import type { CustomerSituation } from 'petshop-shared-api';
import { InvalidRequestException, Repository, type Criterion } from 'wdc-framework-domain';
import { MemoryCriterionTranslator, MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { MemoryScope } from '../base/memory_scope';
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
  static readonly QUERY: MemoryQuery<Customer, CustomerRow> = new MemoryQueryBuilder<Customer, CustomerRow>()
    .setBeanFactory(() => new Customer())
    .setTable(MemoryScope.source((db) => db.tables.customers))
    .setOrdering((criteria) => CustomerRepositoryImpl.orderingOf(criteria))
    .setProjectionCheck((projection) => CustomerRepositoryImpl.checkProjection(projection))
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (r) => r.id,
    )
    .addStr(
      'name',
      (b) => b.name,
      (b, v) => (b.name = v),
      (r) => r.name,
    )
    .addStr(
      'cpf',
      (b) => b.cpf,
      (b, v) => (b.cpf = v),
      (r) => r.cpf,
    )
    .addStr(
      'email',
      (b) => b.email,
      (b, v) => (b.email = v),
      (r) => r.email,
    )
    .addStr(
      'cep',
      (b) => b.cep,
      (b, v) => (b.cep = v),
      (r) => r.cep,
    )
    .addStr(
      'address',
      (b) => b.address,
      (b, v) => (b.address = v),
      (r) => r.address,
    )
    .addBit(
      'marketing',
      (b) => b.marketing,
      (b, v) => (b.marketing = v),
      (r) => r.marketing,
    )
    .addI32(
      'balance',
      (b) => b.balance,
      (b, v) => (b.balance = v),
      (r) => r.balance,
    )
    .addStr(
      'createdAt',
      (b) => b.createdAt,
      (b, v) => (b.createdAt = v),
      (r) => r.createdAt,
    )
    // derived, read-only: the pet count and the situation on the reference day (the request's scope)
    .addI32(
      'petCount',
      (b) => b.petCount,
      (b, v) => (b.petCount = v),
      (r) => petCountOf(r),
    )
    .addEnm(
      'situation',
      (b) => b.situation,
      (b, v) => (b.situation = v),
      (r) => situationIn(MemoryScope.current().day)(r),
      'active',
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
        'referredBy',
        (b) => b.referredBy,
        (b, v) => (b.referredBy = v),
        CustomerRepositoryImpl.QUERY,
        { parent: (r) => r.referredBy, child: (r) => r.id },
        (key) => key.addI64('id', (r) => r.referredBy),
      );
      qb.addBeanListField(
        'phones',
        (b) => b.phones,
        (b, v) => (b.phones = v),
        CustomerPhoneMapping.QUERY,
        { parent: (r) => r.id, child: (r) => r['customerId'] },
      );
      qb.addBeanListField(
        'pets',
        (b) => b.pets,
        (b, v) => (b.pets = v),
        PetRepositoryImpl.QUERY,
        { parent: (r) => r.id, child: (r) => r.customerId },
      );
    })
    .lazy((qb) => CustomerRepositoryImpl.applyConditions(qb))
    .build();

  /** What a query that starts from the customers must not be asked for (see the SQL repository). */
  static checkProjection(projection: Customer): void {
    for (const pet of projection.pets ?? []) {
      if ((pet?.customer?.pets?.length ?? 0) > 0) throw new InvalidRequestException("The pets of a customer do not bring the customer's pets again");
    }
  }

  /** The requested ordering (`CUSTOMER_ORDER_FIELDS` terms), with the key as tie-breaker; none: by key. */
  static orderingOf(criteria: unknown): SortKey<CustomerRow>[] {
    if (!(criteria instanceof CustomerCriteria) || !criteria.orderBy) return [MemoryOrder.asc((r) => r.id)];
    const keys = customerOrderTerms(criteria.orderBy).map(({ field, desc }) => {
      const get =
        field === 'situation'
          ? situationIn(customerSituationDay(criteria.situationDay))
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
    qb.addCriterion('customerId', (r) => r.id)
      .addCriterion('unitId', (r) => r.unitId)
      .addCriterion('cpf', (r) => r.cpf)
      .addCriterion('name', (r) => r.name)
      .addCriterion('email', (r) => r.email)
      .addCriterion('referredBy', (r) => r.referredBy)
      .addCriterion('createdAt', (r) => r.createdAt)
      .addCriterion('balance', (r) => r.balance)
      .addCriterion('marketing', (r) => r.marketing)
      // the situation on the criterion's reference day (derived, not a column)
      .addCriterionCondition('situation', (criterion: Criterion<unknown, unknown>) => {
        const day = (criterion as SituationCriterion<unknown>).day();
        const onValue = MemoryCriterionTranslator.translate(
          (item: { value: CustomerSituation }) => item.value,
          criterion as Criterion<unknown, CustomerSituation>,
        );
        if (!onValue) return null;
        return (r) => onValue({ value: situationIn(day)(r) });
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
    return this.inScope(() => CustomerRepositoryImpl.QUERY.count(criteria), criteria?.situationDay);
  }

  async fetch(criteria: CustomerCriteria, offset = 0, limit = 0): Promise<Customer[]> {
    const projection = MemoryRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return this.inScope(() => CustomerRepositoryImpl.QUERY.fetch(criteria, projection, offset, limit), criteria?.situationDay);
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
    const ids = this.inScope(() => CustomerRepositoryImpl.QUERY.rows(criteria).map((r) => r.id), criteria.situationDay);
    this.deleteChildren(this.db.child('customer_phones'), 'customerId', ids);
    for (const id of ids) this.db.tables.customers.delete(id);
    return ids.length;
  }
}
