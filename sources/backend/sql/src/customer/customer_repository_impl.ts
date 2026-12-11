/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The customers over SQL, with their phones (child table, in cascade) and the derived situation and pet count.
 */
import { Customer, CustomerCriteria, CustomerRepository, customerOrderTerms, customerSituationDay, type CustomerPhone } from 'petshop-backend-domain';
import { InvalidRequestException, Repository, RowCap } from 'wdc-framework-domain';
import {
  CriterionTranslator,
  deleteFrom,
  insertInto,
  JsonQueryBuilder,
  nextval,
  noCondition,
  select,
  update,
  type Condition,
  type Field,
  type Insert,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type SortField,
} from 'wdc-framework-sql';
import { QueryScope } from '../base/query_scope';
import { SqlRepositoryBase } from '../base/sql_repository_base';
import { PetRepositoryImpl } from '../pet/pet_repository_impl';
import { UnitRepositoryImpl } from '../unit/unit_repository_impl';
import { CustomerPhoneMapping } from './customer_phone_mapping';
import { petCountExpr, situationExpr } from './customer_situation_sql';
import { EN_CUSTOMER, SQ_CUSTOMER, type EnCustomer } from './en_customer';
import { EN_CUSTOMER_PHONE, type EnCustomerPhone } from './en_customer_phone';

const changed = Repository.changed;
const { isoMinute } = SqlRepositoryBase;

/** The phones as values (what `update` compares to decide whether to rewrite them). */
const phonesOf = (c: Customer) => c.phones?.map((p) => p.phone);

export class CustomerRepositoryImpl extends SqlRepositoryBase<Customer, CustomerCriteria, number> implements CustomerRepository {
  static readonly QUERY: JsonQuery<Customer, EnCustomer> = new JsonQueryBuilder<Customer, EnCustomer>()
    .setAlias('c')
    .setBeanFactory(() => new Customer())
    .setTableFactory((alias) => EN_CUSTOMER.as(alias))
    .setOrdering((t, criteria) => CustomerRepositoryImpl.orderingOf(t, criteria))
    .setProjectionCheck((projection) => CustomerRepositoryImpl.checkProjection(projection))
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (t) => t.ID,
    )
    .addStr(
      'name',
      (b) => b.name,
      (b, v) => (b.name = v),
      (t) => t.NAME,
    )
    .addStr(
      'cpf',
      (b) => b.cpf,
      (b, v) => (b.cpf = v),
      (t) => t.CPF,
    )
    .addStr(
      'email',
      (b) => b.email,
      (b, v) => (b.email = v),
      (t) => t.EMAIL,
    )
    .addStr(
      'cep',
      (b) => b.cep,
      (b, v) => (b.cep = v),
      (t) => t.CEP,
    )
    .addStr(
      'address',
      (b) => b.address,
      (b, v) => (b.address = v),
      (t) => t.ADDRESS,
    )
    .addBit(
      'marketing',
      (b) => b.marketing,
      (b, v) => (b.marketing = v),
      (t) => t.MARKETING,
    )
    .addI32(
      'balance',
      (b) => b.balance,
      (b, v) => (b.balance = v),
      (t) => t.BALANCE,
    )
    .addStr(
      'createdAt',
      (b) => b.createdAt,
      (b, v) => (b.createdAt = v),
      (t) => isoMinute(t.CREATED_AT),
    )
    // derived, read-only: the pet count and the situation on the reference day (the request's scope)
    .addI32(
      'petCount',
      (b) => b.petCount,
      (b, v) => (b.petCount = v),
      (t) => petCountExpr(t),
    )
    .addEnm(
      'situation',
      (b) => b.situation,
      (b, v) => (b.situation = v),
      'active',
      (text) => (text === 'active' || text === 'inactive' || text === 'debtor' ? text : null),
      (t) => situationExpr(t, QueryScope.current().day),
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
        'referredBy',
        (b) => b.referredBy,
        (b, v) => (b.referredBy = v),
        CustomerRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().REFERRED_BY), CustomerRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.REFERRED_BY),
      );
      qb.addBeanListField(
        'phones',
        (b) => b.phones,
        (b, v) => (b.phones = v),
        CustomerPhoneMapping.QUERY,
        (cq) => cq.where(cq.getChildTable().CUSTOMER_ID.eq(cq.getSuperTable().ID)),
      );
      qb.addBeanListField(
        'pets',
        (b) => b.pets,
        (b, v) => (b.pets = v),
        PetRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().CUSTOMER_ID.eq(cq.getSuperTable().ID), PetRepositoryImpl.applyConditions(cq)),
      );
    })
    .build();

  /**
   * What a query that starts from the customers must not be asked for: the pets of a customer with the customer's pets
   * again (a pet's customer is the way back of the customer's pets).
   */
  static checkProjection(projection: Customer): void {
    for (const pet of projection.pets ?? []) {
      if ((pet?.customer?.pets?.length ?? 0) > 0) throw new InvalidRequestException("The pets of a customer do not bring the customer's pets again");
    }
  }

  /**
   * The requested ordering (`CustomerCriteria.orderBy`: `CUSTOMER_ORDER_FIELDS` terms, `situation:asc,balance:desc`),
   * always with the key as tie-breaker; none: by key. Ordering by the situation needs the criteria's reference day.
   */
  static orderingOf(t: EnCustomer, criteria: unknown): SortField[] {
    if (!(criteria instanceof CustomerCriteria) || !criteria.orderBy) return [t.ID.asc()];
    const fields = customerOrderTerms(criteria.orderBy).map(({ field, desc }) => {
      const expr: Field<unknown> =
        field === 'situation'
          ? situationExpr(t, customerSituationDay(criteria.situationDay))
          : field === 'balance'
            ? t.BALANCE
            : field === 'createdAt'
              ? t.CREATED_AT
              : t.ID;
      return desc ? expr.desc() : expr.asc();
    });
    return [...fields, t.ID.asc()];
  }

  // :: Conditions (also for the mappings that filter a collection of customers)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnCustomer>): Condition {
    return cq.criteria instanceof CustomerCriteria ? CustomerRepositoryImpl.conditions(cq.getChildTable(), cq.criteria) : noCondition();
  }

  static conditions(t: EnCustomer, criteria: CustomerCriteria | null | undefined): Condition {
    return new ApplyConditions(t).apply(criteria);
  }

  // :: CustomerRepository

  newProjection(): Customer {
    return CustomerRepository.newProjection();
  }

  fetchById(id: number, projection?: Customer | null): Promise<Customer | null> {
    return CustomerRepository.fetchById(this, id, projection);
  }

  count(criteria: CustomerCriteria): Promise<number> {
    return this.countWhere(EN_CUSTOMER, (t) => CustomerRepositoryImpl.conditions(t, criteria), criteria?.situationDay);
  }

  async fetch(criteria: CustomerCriteria, offset = 0, limit = 0): Promise<Customer[]> {
    const queryLimit = RowCap.queryLimit(offset, limit);
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    const rows = await this.fetchBeans(
      CustomerRepositoryImpl.QUERY,
      projection,
      (t, q) =>
        this.slice(
          t,
          q,
          (x) => x.ID,
          (x) => CustomerRepositoryImpl.conditions(x, criteria),
          (x) => CustomerRepositoryImpl.orderingOf(x, criteria),
          offset,
          queryLimit,
        ),
      criteria?.situationDay,
    );
    return RowCap.fetched(limit, rows);
  }

  async insert(customer: Customer): Promise<boolean> {
    customer.id ??= await nextval(this.executor, SQ_CUSTOMER);
    const step = insertInto(EN_CUSTOMER).set(EN_CUSTOMER.ID, customer.id);
    if (customer.name != null) step.set(EN_CUSTOMER.NAME, customer.name);
    if (customer.cpf != null) step.set(EN_CUSTOMER.CPF, customer.cpf);
    if (customer.email != null) step.set(EN_CUSTOMER.EMAIL, customer.email);
    if (customer.cep != null) step.set(EN_CUSTOMER.CEP, customer.cep);
    if (customer.address != null) step.set(EN_CUSTOMER.ADDRESS, customer.address);
    if (customer.referredBy?.id != null) step.set(EN_CUSTOMER.REFERRED_BY, customer.referredBy.id);
    if (customer.marketing != null) step.set(EN_CUSTOMER.MARKETING, customer.marketing);
    if (customer.balance != null) step.set(EN_CUSTOMER.BALANCE, customer.balance);
    if (customer.createdAt != null) step.set(EN_CUSTOMER.CREATED_AT, customer.createdAt);
    if (customer.unit?.id != null) step.set(EN_CUSTOMER.UNIT_ID, customer.unit.id);
    const inserted = (await this.execute(() => step)) > 0;
    if (inserted) await this.insertChildren(EN_CUSTOMER_PHONE, (t) => t.CUSTOMER_ID, customer.id, customer.phones, setPhone);
    return inserted;
  }

  async update(newBean: Customer, oldBean?: Customer | null, projection?: Customer | null): Promise<boolean> {
    const id = SqlRepositoryBase.requireKey(newBean?.id, 'update of Customer');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    const step = update(EN_CUSTOMER).set(EN_CUSTOMER.ID, id);
    let hasChanges = false;
    if (changed(newBean, oldBean, projection, (c) => c.name)) {
      step.set(EN_CUSTOMER.NAME, newBean.name ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (c) => c.cpf)) {
      step.set(EN_CUSTOMER.CPF, newBean.cpf ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (c) => c.email)) {
      step.set(EN_CUSTOMER.EMAIL, newBean.email ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (c) => c.cep)) {
      step.set(EN_CUSTOMER.CEP, newBean.cep ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (c) => c.address)) {
      step.set(EN_CUSTOMER.ADDRESS, newBean.address ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (c) => c.referredBy?.id)) {
      step.set(EN_CUSTOMER.REFERRED_BY, newBean.referredBy?.id ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (c) => c.marketing)) {
      step.set(EN_CUSTOMER.MARKETING, newBean.marketing ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (c) => c.balance)) {
      step.set(EN_CUSTOMER.BALANCE, newBean.balance ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (c) => c.createdAt)) {
      step.set(EN_CUSTOMER.CREATED_AT, newBean.createdAt ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (c) => c.unit?.id)) {
      step.set(EN_CUSTOMER.UNIT_ID, newBean.unit?.id ?? null);
      hasChanges = true;
    }
    let updated = hasChanges && (await this.execute(() => step.where(EN_CUSTOMER.ID.eq(id)))) > 0;
    // the phones: rewritten when projected and changed
    if (changed(newBean, oldBean, projection, phonesOf)) {
      await this.replaceChildren(EN_CUSTOMER_PHONE, (t) => t.CUSTOMER_ID, id, newBean.phones, setPhone);
      updated = true;
    }
    return updated;
  }

  async delete(criteria: CustomerCriteria): Promise<number> {
    // customers go by any of their fields, but not by none: empty criteria would delete every customer
    if (!SqlRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of Customer without any criterion');
    const where = () => CustomerRepositoryImpl.conditions(EN_CUSTOMER, criteria);
    await this.deleteChildrenWhere(
      EN_CUSTOMER_PHONE,
      (t) => t.CUSTOMER_ID,
      () => select(EN_CUSTOMER.ID).from(EN_CUSTOMER).where(where()),
    );
    return this.execute(() => deleteFrom(EN_CUSTOMER).where(where()));
  }
}

/** A phone's columns. */
function setPhone(step: Insert, t: EnCustomerPhone, phone: CustomerPhone): void {
  step.set(t.PHONE, phone.phone ?? null);
}

/** The customers' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(readonly t: EnCustomer) {}

  apply(criteria: CustomerCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    const t = this.t;
    const situation = criteria.situation();
    return CriterionTranslator.and([
      CriterionTranslator.translate(t.ID, criteria.customerId()),
      CriterionTranslator.translate(t.UNIT_ID, criteria.unitId()),
      CriterionTranslator.translate(t.CPF, criteria.cpf()),
      CriterionTranslator.translate(t.NAME, criteria.name()),
      CriterionTranslator.translate(t.EMAIL, criteria.email()),
      CriterionTranslator.translate(t.REFERRED_BY, criteria.referredBy()),
      CriterionTranslator.translate(t.CREATED_AT, criteria.createdAt()),
      CriterionTranslator.translate(t.BALANCE, criteria.balance()),
      CriterionTranslator.translate(t.MARKETING, criteria.marketing()),
      // the situation on the criterion's reference day (an expression, not a column)
      situation.isSet() ? CriterionTranslator.translate(situationExpr(t, situation.day()), situation) : null,
      CriterionTranslator.anyOf(criteria.anyOf() as CustomerCriteria[], (group) => this.apply(group)),
    ]);
  }
}
