/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /customers` on the server: search, situation and unit; sorting and page (default: name).
 *
 * The situation (active, inactive, debtor) is a repository criterion (`CustomerCriteria.situation`, as of today): the
 * backend filters and sorts by it in the query (SQL in an expression; memory with the stored last activity), instead
 * of the service computing it for every customer.
 *
 * - **No search and an order the repository reproduces** (`CUSTOMER_ORDER_FIELDS`: id, situation, balance,
 *   registration): the repository counts and delivers only the page.
 * - **Otherwise** (accent-insensitive search, name/CPF in Portuguese order, pet count, unit): the filtered customers
 *   (unit and situation in the repository) are sorted and paged here, as before.
 *
 * In both, the page rows get the situation from a single query (the active ones among them; debtor is the balance).
 */
import { CustomerQuery } from 'petshop-shared-api';
import type { Customer, CustomerRow, CustomerSituation, SortTerm } from 'petshop-shared-api';
import { CUSTOMER_ORDER_FIELDS, CustomerCriteria, customerOrderBy } from 'petshop-backend-domain';
import { readSortParam, sortBy, textFilter, type Sortable } from '../../query';
import { pageWithin, queryChoice, queryId, queryPaging, queryText } from '../../rest/params';
import { type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { CUSTOMER_SITUATIONS } from 'petshop-backend-domain/seed/campaigns';
import { customerRowsWith } from '../shared-data';
import { today } from './customer_mapping';

const CUSTOMER_SORT: Sortable<CustomerRow> = {
  id: (r) => r.id,
  name: (r) => r.name,
  cpf: (r) => r.cpf,
  createdAt: (r) => r.createdAt,
  balance: (r) => r.balance,
  petCount: (r) => r.petCount,
  unitName: (r) => r.unitName,
  situation: (r) => r.situation,
};

const DEFAULT_ORDER: readonly SortTerm[] = [{ field: 'name', desc: false }];

/** The fields that need the whole row (pet count, unit) to sort. */
const ROW_FIELDS = new Set(['petCount', 'unitName']);

export class CustomerQueryResource extends CustomerQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<CustomerQuery.Outcome> {
    const { data } = this.deps;
    const query = this.queryParams;
    const situation = queryChoice(query, 'situation', CUSTOMER_SITUATIONS);
    const unitId = queryId(query, 'unit');
    const search = textFilter<Customer>(queryText(query, 'q'), (c) => `${c.name} ${c.cpf} ${c.email} ${c.phones.join(' ')}`);
    const terms = readSortParam(queryText(query, 'sort') ?? null, Object.keys(CUSTOMER_SORT));
    const order = terms.length ? terms : DEFAULT_ORDER;
    const { size, requested } = queryPaging(query);
    const day = today({ data });
    const criteria = () => {
      const c = new CustomerCriteria().on(day);
      if (unitId !== undefined) c.unitId().eq(unitId);
      if (situation) c.situation().eq(situation);
      return c;
    };
    // the situation of known customers: the filter's, or debtor by the balance and active/inactive by the active ones among them
    const situations = async (ids: readonly number[] | undefined): Promise<(c: Customer) => CustomerSituation> => {
      if (situation) return () => situation;
      const active = ids ? new CustomerCriteria().on(day).customerId().in(ids) : criteria();
      const activeIds = new Set((await data.customers.list(active.situation().eq('active'))).map((c) => c.id));
      return (c) => (c.balance < 0 ? 'debtor' : activeIds.has(c.id) ? 'active' : 'inactive');
    };
    const pageRows = async (customers: readonly Customer[]) =>
      customers.length === 0 ? [] : customerRowsWith(data, customers, await situations(customers.map((c) => c.id)));

    if (!search && order.every((t) => (CUSTOMER_ORDER_FIELDS as readonly string[]).includes(t.field))) {
      const total = await data.customers.count(criteria());
      const page = pageWithin(requested, total, size);
      const customers = total === 0 ? [] : await data.customers.fetch(criteria().withOrderBy(customerOrderBy(order)), page * size, size);
      return this.outcome({ page: { items: await pageRows(customers), total, page, size } });
    }

    const customers = (await data.customers.list(criteria())).filter((c) => !search || search(c));
    const page = pageWithin(requested, customers.length, size);
    if (order.some((t) => ROW_FIELDS.has(t.field))) {
      // sort by the rows: all of them built (with everyone's situation, if there is no filter)
      const rows = await customerRowsWith(data, customers, await situations(undefined));
      const sorted = sortBy(rows, order, CUSTOMER_SORT);
      return this.outcome({ page: { items: sorted.slice(page * size, page * size + size), total: sorted.length, page, size } });
    }
    const situationOf = order.some((t) => t.field === 'situation') ? await situations(undefined) : undefined;
    const sortable = { ...CUSTOMER_SORT, situation: (c: Customer) => situationOf?.(c) } as unknown as Sortable<Customer>;
    const slice = sortBy(customers, order, sortable).slice(page * size, page * size + size);
    return this.outcome({ page: { items: await pageRows(slice), total: customers.length, page, size } });
  }
}
