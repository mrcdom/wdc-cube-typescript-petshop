/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The customer list over the index (`PetshopRepo.customerList` when the backend has a search side): the criteria, the
 * order and the slices of `CustomerRepositoryImpl`, with its answers, plus the orders the SQL repository leaves to the
 * service (the texts in the Portuguese collation, the pet count, the unit's name).
 *
 * - The situation on the reference day (`CustomerCriteria.on`) is not stored: it becomes conditions on the balance,
 *   the registration's day and the activity days (`situationIs`). Ordering by it (`active`, `debtor`, `inactive`, as
 *   SQL orders their names) reads the three situations one after the other, each in the order of the other terms: so
 *   the situation orders only as the first term (`orders`); the list orders the rest in the service.
 * - The texts order by their sort keys (code points, as the Portuguese collation the service sorts by), an absent key
 *   last ascending and first descending (an empty text: last, then first); every order ends with the id.
 * - The search: each word, folded (`Words.fold`), inside the folded name, CPF, e-mail or one of the phones
 *   (`containingFolded` on their `fold` subfields), as SQL's folded patterns.
 * - A slice past the last customer answers nothing, as SQL does, also where it would end past the index's window.
 * - The index answers the keys of the slice and the total; the rows come from SQL by key (`rowsByKey`), with the
 *   projection asked for and the situation on the criteria's day, as the SQL repository reads them.
 */
import {
  Customer,
  CustomerCriteria,
  customerListOrderTerms,
  dates,
  fetchAll,
  INACTIVE_AFTER_DAYS,
  type CountGroup,
  type CustomerListOrderField,
  type CustomerListRepository,
  type CustomerRepository,
} from 'petshop-backend-domain';
import type { CustomerSituation } from 'petshop-shared-api';
import { InvalidRequestException, ProjectionValues, RowCap, TextCriterion, Words, type Counted, type Predicate } from 'wdc-persistence-domain';
import { countEachOver } from '../count_each';
import { EsCriterionTranslator as T, type DocQuery, type DocSort, type EsQuery } from 'wdc-persistence-elastic';
import type { CustomerDocument } from './customer_document';
import { CUSTOMERS_MAX_RESULT_WINDOW } from './customer_documents';
import { asksKeyOnly, rowsByKey } from '../rows_by_key';

const PV = ProjectionValues.INSTANCE;

/** The situations in the order SQL orders them (by name). */
const SITUATION_ORDER: readonly CustomerSituation[] = ['active', 'debtor', 'inactive'];

/** The first day of the window a customer active on `day` has activity in (`INACTIVE_AFTER_DAYS` before it). */
function activeSince(day: number): number {
  return day - INACTIVE_AFTER_DAYS;
}

export class CustomerSearchRepository implements CustomerListRepository {
  constructor(
    readonly entries: DocQuery<CustomerDocument>,
    /** The request's today (`YYYY-MM-DD`): the situation's day when the criteria have none, as SQL's query ambient. */
    readonly today: () => string,
    /** The request's SQL repository: the rows by key. */
    readonly rows: CustomerRepository,
  ) {}

  /** Every term of `CUSTOMER_LIST_ORDER_FIELDS`, the situation only as the first one. */
  orders(orderBy: string): boolean {
    try {
      return customerListOrderTerms(orderBy).every((term, i) => i === 0 || term.field !== 'situation');
    } catch {
      return false;
    }
  }

  count(criteria: CustomerCriteria): Promise<number> {
    return this.entries.fetchCount(this.#where(criteria));
  }

  /** The count of each case with the criteria (`countEachOver`): with a group, one aggregate by the field. */
  countEach<K extends string>(criteria: CustomerCriteria, cases: { readonly [P in K]: CustomerCriteria }, group?: CountGroup): Promise<Record<K, number>> {
    const conditions = Object.fromEntries(Object.entries<CustomerCriteria>(cases).map(([key, which]) => [key, this.#where(which)])) as Record<
      K,
      EsQuery | null
    >;
    return countEachOver(this.entries, this.#where(criteria), conditions, group);
  }

  async fetch(criteria: CustomerCriteria, offset = 0, limit = 0): Promise<Customer[]> {
    if (this.#bySituation(criteria)) return [...(await this.#situationSlice(criteria, offset, limit)).items];
    if (this.#pastWindow(offset, limit) && offset >= (await this.count(criteria))) return [];
    // prettier-ignore
    const keys = await this.entries.fetch({ id: PV.i64 }, this.#where(criteria), {
      orderBy: this.#order(criteria),
      offset,
      limit:   RowCap.queryLimit(offset, limit),
    });
    return this.#rowsOf(RowCap.fetched(limit, keys), criteria);
  }

  async fetchAndCount(criteria: CustomerCriteria, offset = 0, limit = 0): Promise<Counted<Customer>> {
    if (this.#bySituation(criteria)) return this.#situationSlice(criteria, offset, limit);
    if (this.#pastWindow(offset, limit)) {
      const totalItems = await this.count(criteria);
      if (offset >= totalItems) return { items: [], totalItems };
    }
    // prettier-ignore
    const { items, totalItems } = await this.entries.fetchAndCount({ id: PV.i64 }, this.#where(criteria), {
      orderBy: this.#order(criteria),
      offset,
      limit:   RowCap.queryLimit(offset, limit),
    });
    return { items: await this.#rowsOf(RowCap.fetched(limit, [...items]), criteria), totalItems };
  }

  /** The rows of the keys the index answered, in its order: from SQL, with the projection and the situation's day asked for. */
  #rowsOf(keys: readonly CustomerDocument[], criteria: CustomerCriteria | null | undefined): Promise<Customer[]> {
    const ids = keys.map((entry) => entry.id!);
    const projection = criteria?.projection;
    if (asksKeyOnly(projection)) return Promise.resolve(ids.map((id) => Object.assign(new Customer(), { id })));
    return rowsByKey(ids, (step) =>
      // prettier-ignore
      fetchAll(this.rows, new CustomerCriteria()
        .on(criteria?.situationDay ?? this.today())
        .customerId().in([...step])
        .withProjection(projection ?? undefined)),
    );
  }

  /** Whether the order starts by the situation. */
  #bySituation(criteria: CustomerCriteria | null | undefined): boolean {
    return !!criteria?.orderBy && customerListOrderTerms(criteria.orderBy)[0]?.field === 'situation';
  }

  /**
   * The slice of an order that starts by the situation: the three situations one after the other (each one's count
   * first), each read in the order of the other terms, the slice cut across them.
   */
  async #situationSlice(criteria: CustomerCriteria, offset: number, limit: number): Promise<Counted<Customer>> {
    const [first, ...rest] = customerListOrderTerms(criteria.orderBy!);
    const day = dates.dayNumber(criteria.situation().day());
    const groups = first!.desc ? [...SITUATION_ORDER].reverse() : SITUATION_ORDER;
    const where = this.#where(criteria);
    const wheres = groups.map((situation) => T.and([where, situationIs(this.entries, situation, day)]));
    const counts = await Promise.all(wheres.map((w) => this.entries.fetchCount(w)));
    const totalItems = counts.reduce((sum, c) => sum + c, 0);
    const end = offset + RowCap.queryLimit(offset, limit);
    const order = [...rest.map(({ field, desc }) => this.#sortOf(field, desc)), this.entries.field('id').asc()];
    const keys: CustomerDocument[] = [];
    let start = 0;
    for (let i = 0; i < groups.length; i++) {
      const from = Math.max(offset, start);
      const to = Math.min(end, start + counts[i]!);
      if (to > from) {
        // prettier-ignore
        keys.push(...(await this.entries.fetch({ id: PV.i64 }, wheres[i], {
          orderBy: order,
          offset:  from - start,
          limit:   to - from,
        })));
      }
      start += counts[i]!;
    }
    return { items: await this.#rowsOf(RowCap.fetched(limit, keys), criteria), totalItems };
  }

  /** Whether the slice ends past the index's window (the engine refuses it). */
  #pastWindow(offset: number, limit: number): boolean {
    return offset + RowCap.queryLimit(offset, limit) > CUSTOMERS_MAX_RESULT_WINDOW;
  }

  #where(criteria: CustomerCriteria | null | undefined): EsQuery | null {
    return new ApplyConditions(this.entries).apply(criteria);
  }

  /** The requested order (the id breaking the ties: the mapping adds it); none: by id. The situation is the caller's. */
  #order(criteria: CustomerCriteria | null | undefined): DocSort[] {
    if (!criteria?.orderBy) return [this.entries.field('id').asc()];
    return customerListOrderTerms(criteria.orderBy).map(({ field, desc }) => this.#sortOf(field, desc));
  }

  /** The sort of a field: its sort key for a text, the value itself for the others. */
  #sortOf(field: CustomerListOrderField, desc: boolean): DocSort {
    const f = (name: keyof CustomerDocument & string) => (desc ? this.entries.field(name).desc() : this.entries.field(name).asc());
    switch (field) {
      case 'name':
        return f('nameSort');
      case 'cpf':
        return f('cpfSort');
      case 'unitName':
        return f('unitSort');
      case 'createdAt':
        return f('createdAt');
      case 'balance':
        return f('balance');
      case 'petCount':
        return f('petCount');
      case 'situation':
        throw new InvalidRequestException('customers: the situation orders only as the first term');
      default:
        return f('id');
    }
  }
}

/**
 * The customers in a situation on `day` (`dates.dayNumber`), by the rule of `situationFrom` over what the document
 * keeps: debtor, a negative balance; active, not a debtor and registered or active within the window; inactive, the
 * rest.
 */
function situationIs(entries: DocQuery<CustomerDocument>, situation: CustomerSituation, day: number): EsQuery {
  const balance = entries.field('balance').exact;
  if (situation === 'debtor') return { range: { [balance]: { lt: 0 } } };
  const since = activeSince(day);
  const activity = entries.nested('activity');
  const recent = T.or([
    { range: { [entries.field('createdDay').exact]: { gte: since } } },
    activity.where({ range: { [activity.field('day').exact]: { gte: since, lte: day } } }),
  ])!;
  const paying: EsQuery = { range: { [balance]: { gte: 0 } } };
  return T.and([paying, situation === 'active' ? recent : T.not(recent)])!;
}

/** The customers' criteria → a query over the documents. */
class ApplyConditions {
  constructor(readonly entries: DocQuery<CustomerDocument>) {}

  apply(criteria: CustomerCriteria | null | undefined): EsQuery | null {
    if (criteria == null) return null;
    const f = (name: keyof CustomerDocument & string) => this.entries.field(name);
    return T.and([
      T.translate(f('id'), criteria.customerId()),
      T.translate(f('unitId'), criteria.unitId()),
      T.translate(f('cpf'), criteria.cpf()),
      T.translate(f('name'), criteria.name()),
      T.translate(f('email'), criteria.email()),
      T.translate(f('referredBy'), criteria.referredBy()),
      T.translate(f('createdAt'), criteria.createdAt()),
      T.translate(f('balance'), criteria.balance()),
      T.translate(f('marketing'), criteria.marketing()),
      this.situation(criteria.situation()),
      this.search(criteria.search()),
      T.anyOf(criteria.anyOf() as CustomerCriteria[], (group) => this.apply(group)),
    ]);
  }

  /** The situation on the criterion's day: its requests as SQL combines them (`EQ`, `NE`, `IN`). */
  situation(criterion: ReturnType<CustomerCriteria['situation']>): EsQuery | null {
    if (!criterion.isSet()) return null;
    const day = dates.dayNumber(criterion.day());
    const is = (situation: CustomerSituation) => situationIs(this.entries, situation, day);
    const clause = (p: Predicate<CustomerSituation>): EsQuery => {
      const values = p.values as CustomerSituation[];
      switch (p.operator) {
        case 'EQ':
          return is(values[0]!);
        case 'NE':
          return T.not(is(values[0]!));
        case 'IN':
          return values.length === 0 ? T.none() : T.or(values.map(is))!;
        default:
          throw new InvalidRequestException(`customers: the situation does not take ${p.operator}`);
      }
    };
    const { all, any, none } = criterion.sets();
    return T.and([...all.map(clause), any.length > 0 ? T.or(any.map(clause)) : null, ...none.map((p) => T.not(clause(p)))]);
  }

  /** Each word inside the folded name, CPF, e-mail or a phone; all of them (`or()`: any). */
  search(criterion: ReturnType<CustomerCriteria['search']>): EsQuery | null {
    if (!criterion.isSet()) return null;
    const each = criterion.values().map((text) => {
      const word = Words.fold(text);
      const inside = (name: keyof CustomerDocument & string) => {
        const pattern = new TextCriterion<undefined>(undefined, 'search');
        pattern.containingFolded(word);
        return T.translate(this.entries.field(name), pattern);
      };
      return T.or([inside('name'), inside('cpf'), inside('email'), inside('phonesSearch')]);
    });
    return criterion.disjunctive() ? T.or(each) : T.and(each);
  }
}
