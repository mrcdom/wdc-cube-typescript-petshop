/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /customers` on the server: search, situation and unit; sorting and page (default: name).
 *
 * The situation (active, inactive, debtor) is a repository criterion and a derived field of the projection
 * (`CustomerCriteria.situation`, `Customer.situation`, as of today): the backend filters, sorts and delivers it in the
 * query (SQL in an expression; memory with the stored last activity).
 *
 * - **No search and an order the repository reproduces** (`CUSTOMER_ORDER_FIELDS`: id, situation, balance,
 *   registration): the repository counts and delivers only the page, with the row projection (one query).
 * - **Otherwise** (accent-insensitive search, name/CPF in Portuguese order, pet count, unit): the filtered customers
 *   (unit and situation in the repository) come with only the fields the search and the order read, are sorted and
 *   paged here, and the page's rows come in one more query.
 */
import { CustomerQuery } from 'petshop-shared-api';
import type { CustomerRow, SortTerm } from 'petshop-shared-api';
import { CUSTOMER_ORDER_FIELDS, CUSTOMER_SITUATIONS, Customer, CustomerCriteria, customerOrderBy, fetchAll } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-framework-domain';
import { normalize } from 'petshop-backend-domain/util/text';
import { readSortParam, sortBy, textFilter, type Sortable } from '../../query';
import { pageWithin, queryChoice, queryId, queryPaging, queryText } from '../../rest/params';
import { type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { customerRowOf, customerRowProjection, customerRowsOf } from '../shared-data';
import { today } from './customer_mapping';

const PV = ProjectionValues.INSTANCE;

/** What the search and the order read of a customer (the row's fields that were asked for). */
type SortRow = Pick<CustomerRow, 'id'> & Partial<CustomerRow>;

const CUSTOMER_SORT: Sortable<SortRow> = {
  id: (r) => r.id,
  name: (r) => r.name,
  cpf: (r) => r.cpf,
  createdAt: (r) => r.createdAt,
  balance: (r) => r.balance,
  petCount: (r) => r.petCount,
  unitName: (r) => r.unitName,
  situation: (r) => r.situation,
};

/** The projection of each field the search and the order may read. */
const FIELD_PROJECTION: Record<string, Customer> = {
  name: { name: PV.str },
  cpf: { cpf: PV.str },
  createdAt: { createdAt: PV.str },
  balance: { balance: PV.i32 },
  petCount: { petCount: PV.i32 },
  unitName: { unit: { id: PV.i64, name: PV.str } },
  situation: { situation: 'active' },
  email: { email: PV.str },
  phones: { phones: PV.singletonList({ phone: PV.str }) },
};

const DEFAULT_ORDER: readonly SortTerm[] = [{ field: 'name', desc: false }];

export class CustomerQueryResource extends CustomerQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<CustomerQuery.Outcome> {
    const { repo } = this.deps;
    const query = this.queryParams;
    const situation = queryChoice(query, 'situation', CUSTOMER_SITUATIONS);
    const unitId = queryId(query, 'unit');
    const search = textFilter<SortRow>(queryText(query, 'q'), (c) => `${c.name} ${c.cpf} ${c.email} ${(c.phones ?? []).join(' ')}`);
    const terms = readSortParam(queryText(query, 'sort') ?? null, Object.keys(CUSTOMER_SORT));
    const order = terms.length ? terms : DEFAULT_ORDER;
    const { size, requested } = queryPaging(query);
    const day = today({ repo });
    // prettier-ignore
    const criteria = () => new CustomerCriteria()
      .on(day)
      .unitId().eq(unitId)
      .situation().eq(situation);

    if (!search && order.every((t) => (CUSTOMER_ORDER_FIELDS as readonly string[]).includes(t.field))) {
      // prettier-ignore
      const total = await repo.customers.count(criteria());
      const page = pageWithin(requested, total, size);
      // prettier-ignore
      const customers = total === 0 ? [] : await repo.customers.fetch(criteria()
        .withOrderBy(customerOrderBy(order))
        .withProjection(customerRowProjection()), page * size, size);
      return this.outcome({ page: { items: customers.map(customerRowOf), total, page, size } });
    }

    // every filtered customer, with only what the search and the order read; then the page's rows. The phones (digits
    // only) are read only when a searched word is a number: a word with a letter never matches inside a phone
    const words = normalize(queryText(query, 'q') ?? '')
      .split(' ')
      .filter(Boolean);
    const searched = search ? ['name', 'cpf', 'email', ...(words.some((w) => /^\d+$/.test(w)) ? ['phones'] : [])] : [];
    const fields = [...order.map((t) => t.field), ...searched];
    const projection: Customer = Object.assign({ id: PV.i64 }, ...fields.map((f) => FIELD_PROJECTION[f] ?? {}));
    // prettier-ignore
    const customers = await fetchAll(repo.customers, criteria()
      .withProjection(projection));

    const rows: SortRow[] = customers.map((c) => ({
      id: c.id!,
      name: c.name,
      cpf: c.cpf,
      email: c.email,
      phones: c.phones?.map((p) => p.phone ?? ''),
      createdAt: c.createdAt,
      balance: c.balance,
      petCount: c.petCount,
      unitName: c.unit?.name,
      situation: c.situation,
    }));
    const found = search ? rows.filter(search) : rows;
    const sorted = sortBy(found, order, CUSTOMER_SORT);
    const page = pageWithin(requested, sorted.length, size);
    const ids = sorted.slice(page * size, page * size + size).map((r) => r.id);
    return this.outcome({ page: { items: await customerRowsOf(repo, ids, day), total: sorted.length, page, size } });
  }
}
