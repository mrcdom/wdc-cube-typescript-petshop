/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The customers over SQL, with their phones (child table, in cascade) and the derived situation and pet count.
 */
import {
  CUSTOMER_SITUATION_VALUES,
  Customer,
  type CustomerListRepository,
  CustomerCriteria,
  CustomerRepository,
  customerOrderTerms,
  customerSituationDay,
  type CustomerPhone,
} from 'petshop-backend-domain';
import { InvalidRequestException, Repository, type Counted } from 'wdc-persistence-domain';
import {
  and,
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
  type Field,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type QueryContext,
  type SortField,
} from 'wdc-persistence-sql';
import { containsFolded, foldedWords } from '../base/folded_words';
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

/** The situations (the first is the projection's sentinel). */

export class CustomerRepositoryImpl extends SqlRepositoryBase<Customer, CustomerCriteria, number> implements CustomerRepository, CustomerListRepository {
  // prettier-ignore
  static readonly QUERY: JsonQuery<Customer, EnCustomer> = new JsonQueryBuilder<Customer, EnCustomer>()
    .setAlias('c')
    .setBeanFactory(() => new Customer())
    .setTableFactory((alias) => EN_CUSTOMER.as(alias))
    .setOrdering((t, criteria, ctx) => CustomerRepositoryImpl.orderingOf(t, criteria, ctx))
    .setProjectionCheck((projection) => CustomerRepositoryImpl.checkProjection(projection))
    .addI64('id',        (t) => t.ID)
    .addStr('name',      (t) => t.NAME)
    .addStr('cpf',       (t) => t.CPF)
    .addStr('email',     (t) => t.EMAIL)
    .addStr('cep',       (t) => t.CEP)
    .addStr('address',   (t) => t.ADDRESS)
    .addBit('marketing', (t) => t.MARKETING)
    .addI32('balance',   (t) => t.BALANCE)
    .addStr('createdAt', (t) => isoMinute(t.CREATED_AT))
    // derived, read-only: the pet count, and the situation on the reference day (the query's ambient)
    .addI32('petCount',  (t) => petCountExpr(t))
    .addEnm('situation', CUSTOMER_SITUATION_VALUES, (t, ctx) => situationExpr(t, ctx.ambient.day))
    .lazy((qb) => qb
      .addBeanField    ('unit',       UnitRepositoryImpl,     (cq) => cq.child.ID.eq(cq.parent.UNIT_ID),     (k) => k.addI64('id', (t) => t.UNIT_ID))
      .addBeanField    ('referredBy', CustomerRepositoryImpl, (cq) => cq.child.ID.eq(cq.parent.REFERRED_BY), (k) => k.addI64('id', (t) => t.REFERRED_BY))
      .addBeanListField('phones',     CustomerPhoneMapping,   (cq) => cq.child.CUSTOMER_ID.eq(cq.parent.ID))
      .addBeanListField('pets',       PetRepositoryImpl,      (cq) => cq.child.CUSTOMER_ID.eq(cq.parent.ID)))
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
  static orderingOf(t: EnCustomer, criteria: unknown, _ctx?: QueryContext): SortField[] {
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
    return cq.criteria instanceof CustomerCriteria ? CustomerRepositoryImpl.conditions(cq.child, cq.criteria, cq.ctx) : noCondition();
  }

  static conditions(t: EnCustomer, criteria: CustomerCriteria | null | undefined, ctx: QueryContext): Condition {
    return new ApplyConditions(t, ctx).apply(criteria);
  }

  // :: CustomerRepository

  /** The terms of `CUSTOMER_ORDER_FIELDS` (the others are ordered by the search index, or in the service). */
  orders(orderBy: string): boolean {
    try {
      customerOrderTerms(orderBy);
      return true;
    } catch {
      return false;
    }
  }

  newProjection(): Customer {
    return CustomerRepository.newProjection();
  }

  fetchById(id: number, projection?: Customer | null): Promise<Customer | null> {
    return CustomerRepository.fetchById(this, id, projection);
  }

  /** One count of each case with the criteria (`CountEachRepository`; the group is the index's), on the criteria's day. */
  countEach<K extends string>(criteria: CustomerCriteria, cases: { readonly [P in K]: CustomerCriteria }): Promise<Record<K, number>> {
    // prettier-ignore
    return SqlRepositoryBase.countsOfCases(cases, (which) => this.countWhere(
      CustomerRepositoryImpl.QUERY,
      (t, ctx) => and(CustomerRepositoryImpl.conditions(t, criteria, ctx), CustomerRepositoryImpl.conditions(t, which, ctx)),
      criteria?.situationDay,
      criteria?.projection,
    ));
  }

  count(criteria: CustomerCriteria): Promise<number> {
    return this.countWhere(
      CustomerRepositoryImpl.QUERY,
      (t, ctx) => CustomerRepositoryImpl.conditions(t, criteria, ctx),
      criteria?.situationDay,
      criteria?.projection,
    );
  }

  fetch(criteria: CustomerCriteria, offset = 0, limit = 0): Promise<Customer[]> {
    return this.fetchWhere(
      CustomerRepositoryImpl.QUERY,
      SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection()),
      (t, ctx) => CustomerRepositoryImpl.conditions(t, criteria, ctx),
      (t, ctx) => CustomerRepositoryImpl.orderingOf(t, criteria, ctx),
      offset,
      limit,
      criteria?.situationDay,
    );
  }

  /** The page and the total in one statement (the customers list). */
  override fetchAndCount(criteria: CustomerCriteria, offset = 0, limit = 0): Promise<Counted<Customer>> {
    return this.fetchAndCountWhere(
      CustomerRepositoryImpl.QUERY,
      SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection()),
      (t, ctx) => CustomerRepositoryImpl.conditions(t, criteria, ctx),
      (t, ctx) => CustomerRepositoryImpl.orderingOf(t, criteria, ctx),
      offset,
      limit,
      criteria?.situationDay,
    );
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
    const inserted = (await this.execute(step)) > 0;
    if (inserted) {
      await this.insertChildren(EN_CUSTOMER_PHONE, (t) => t.CUSTOMER_ID, customer.id, customer.phones, setPhone);
      await this.changed('customers', [customer.id]);
    }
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
    const renamed = changed(newBean, oldBean, projection, (c) => c.name);
    if (renamed) {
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
    let updated = hasChanges && (await this.execute(step.where(EN_CUSTOMER.ID.eq(id)))) > 0;
    // the phones: rewritten when projected and changed
    if (changed(newBean, oldBean, projection, phonesOf)) {
      await this.replaceChildren(EN_CUSTOMER_PHONE, (t) => t.CUSTOMER_ID, id, newBean.phones, setPhone);
      updated = true;
    }
    if (updated) await this.changed('customers', [id]);
    // the customer's pets hold the name
    if (updated && renamed) await this.changed('customerNames', [id]);
    return updated;
  }

  async delete(criteria: CustomerCriteria): Promise<number> {
    // customers go by any of their fields, but not by none: empty criteria would delete every customer
    if (!SqlRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of Customer without any criterion');
    const where = () => CustomerRepositoryImpl.conditions(EN_CUSTOMER, criteria, this.queryContext());
    // the keys the search side deletes, read before they go
    await this.changedOf('customers', select(EN_CUSTOMER.ID).from(EN_CUSTOMER).where(where()));
    await this.deleteChildrenWhere(EN_CUSTOMER_PHONE, (t) => t.CUSTOMER_ID, select(EN_CUSTOMER.ID).from(EN_CUSTOMER).where(where()));
    return this.execute(deleteFrom(EN_CUSTOMER).where(where()));
  }
}

/** A phone's columns. */
function setPhone(step: ColumnSetter, t: EnCustomerPhone, phone: CustomerPhone): void {
  step.set(t.PHONE, phone.phone ?? null);
}

/** The customers' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(
    readonly t: EnCustomer,
    readonly ctx: QueryContext,
  ) {}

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
      this.search(criteria),
      CriterionTranslator.anyOf(criteria.anyOf() as CustomerCriteria[], (group) => this.apply(group)),
    ]);
  }

  /** Each word in the name, the CPF, the e-mail or a phone (folded patterns: the trigram indexes of migration 5). */
  private search(criteria: CustomerCriteria): Condition | null {
    const t = this.t;
    return foldedWords(criteria.search(), (word) => {
      const p = EN_CUSTOMER_PHONE.as(this.ctx.alias('cph'));
      return [
        containsFolded(t.NAME, word),
        containsFolded(t.CPF, word),
        containsFolded(t.EMAIL, word),
        exists(selectOne().from(p).where(p.CUSTOMER_ID.eq(t.ID), containsFolded(p.PHONE, word))),
      ];
    });
  }
}
