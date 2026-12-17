/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /customers` on the server: search, situation and unit; sorting and page (default: name).
 *
 * The situation (active, inactive, debtor) is a repository criterion and a derived field of the projection
 * (`CustomerCriteria.situation`, `Customer.situation`, as of today): the backend filters, sorts and delivers it in the
 * query (an SQL expression).
 *
 * The search is a repository criterion too (`CustomerCriteria.search`: each word in the name, the CPF, the e-mail or
 * a phone, accents and case aside, in the query).
 *
 * - **An order the repository reproduces** (`CUSTOMER_ORDER_FIELDS`: id, situation, balance, registration): the
 *   repository delivers the page, with the row projection, and the total in one read (`fetchAndCount`); a page past
 *   the last becomes the last, read again only then.
 * - **Otherwise** (name/CPF in Portuguese order, pet count, unit): the filtered customers come with only the fields
 *   the order reads, are sorted and paged here, and the page's rows come in one more query.
 */
import { CUSTOMER_SORT_FIELDS, CustomerQuery, PAGE_SIZES } from 'petshop-shared-api';
import type { CustomerRow, SortTerm } from 'petshop-shared-api';
import { CUSTOMER_ORDER_FIELDS, Customer, CustomerCriteria, customerOrderBy, fetchAll } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';
import { sortBy, type SortableFields } from '../../query';
import { pageWithin } from '../../rest/params';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { customerRowOf, customerRowProjection, customerRowsOf } from '../shared-data';
import { today } from './customer_mapping';

const PV = ProjectionValues.INSTANCE;

/** What the order reads of a customer (the row's fields that were asked for). */
type SortRow = Pick<CustomerRow, 'id'> & Partial<CustomerRow>;

const CUSTOMER_SORT: SortableFields<SortRow, typeof CUSTOMER_SORT_FIELDS> = {
  id: (r) => r.id,
  name: (r) => r.name,
  cpf: (r) => r.cpf,
  createdAt: (r) => r.createdAt,
  balance: (r) => r.balance,
  petCount: (r) => r.petCount,
  unitName: (r) => r.unitName,
  situation: (r) => r.situation,
};

/** The projection of each field the order may read. */
const FIELD_PROJECTION: Record<string, Customer> = {
  name: { name: PV.str },
  cpf: { cpf: PV.str },
  createdAt: { createdAt: PV.str },
  balance: { balance: PV.i32 },
  petCount: { petCount: PV.i32 },
  unitName: { unit: { id: PV.i64, name: PV.str } },
  situation: { situation: 'active' },
};

const DEFAULT_ORDER: readonly SortTerm[] = [{ field: 'name', desc: false }];

export class CustomerQueryImpl extends ApiImpl<CustomerQuery> {
  constructor() {
    super(CustomerQuery);
  }

  async execute(action: CustomerQuery, session: ServerSession): Promise<CustomerQuery.Outcome> {
    const { repo } = session;
    const situation = action.situation;
    const unitId = action.unit;
    const terms = action.sort;
    const order = terms.length ? terms : DEFAULT_ORDER;
    const size = action.size ?? PAGE_SIZES[0];
    const requested = action.page ?? 0;
    const day = today({ repo });
    // prettier-ignore
    const criteria = () => new CustomerCriteria()
      .on(day)
      .unitId().eq(unitId)
      .situation().eq(situation)
      .search().words(action.search);

    if (order.every((t) => (CUSTOMER_ORDER_FIELDS as readonly string[]).includes(t.field))) {
      // prettier-ignore
      const sorted = criteria()
        .withOrderBy(customerOrderBy(order))
        .withProjection(customerRowProjection());
      // the page and the total in one read; a page past the last becomes the last (read again, only then)
      // prettier-ignore
      let { items: customers, totalItems: total } = await repo.customers.fetchAndCount(sorted, requested * size, size);
      const page = pageWithin(requested, total, size);
      // prettier-ignore
      if (page !== requested) customers = await repo.customers.fetch(sorted, page * size, size);
      return action.outcome({ page: { items: customers.map(customerRowOf), total, page, size } });
    }

    // every filtered customer, with only what the order reads; then the page's rows
    const projection: Customer = Object.assign({ id: PV.i64 }, ...order.map((t) => FIELD_PROJECTION[t.field] ?? {}));
    // prettier-ignore
    const customers = await fetchAll(repo.customers, criteria()
      .withProjection(projection));

    const rows: SortRow[] = customers.map((c) => ({
      id: c.id!,
      name: c.name,
      cpf: c.cpf,
      createdAt: c.createdAt,
      balance: c.balance,
      petCount: c.petCount,
      unitName: c.unit?.name,
      situation: c.situation,
    }));
    const sorted = sortBy(rows, order, CUSTOMER_SORT);
    const page = pageWithin(requested, sorted.length, size);
    const ids = sorted.slice(page * size, page * size + size).map((r) => r.id);
    return action.outcome({ page: { items: await customerRowsOf(repo, ids, day), total: sorted.length, page, size } });
  }
}
