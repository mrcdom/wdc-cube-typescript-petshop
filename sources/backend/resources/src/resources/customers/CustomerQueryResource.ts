/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /customers` on the server: busca, situação e unidade; ordenação e página (padrão: nome).
 *
 * A situação (ativo, inativo, devedor) é critério do repositório (`CustomerCriteria.situation`, no dia de hoje): o
 * backend filtra e ordena por ela na consulta (o SQL numa expressão; a memória com a última atividade guardada), em vez
 * de o serviço calcular a de todos os tutores.
 *
 * - **Sem busca e com uma ordem que o repositório reproduz** (`CUSTOMER_ORDER_FIELDS`: id, situação, saldo,
 *   cadastro): o repositório conta e entrega só a página.
 * - **Senão** (busca sem acento, nome/CPF pela ordem do português, contagem de pets, unidade): os tutores filtrados
 *   (unidade e situação no repositório) são ordenados e paginados aqui, como antes.
 *
 * Em ambos, as linhas da página levam a situação de uma consulta só (os ativos entre eles; devedor é o saldo).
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

/** Os campos que pedem a linha inteira (contagem de pets, unidade) para ordenar. */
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
    // a situação de tutores conhecidos: a do filtro, ou devedor pelo saldo e ativo/inativo pelos ativos entre eles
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
      // ordena pelas linhas: todas montadas (com a situação de todos, se não houver filtro)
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
