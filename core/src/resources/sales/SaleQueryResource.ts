/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /vendas` no servidor: a página da consulta, com a soma das pagas.
 */
import { SaleQuery } from 'petshop-api';
import { paginate } from '../../query';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { filteredSales, queryContext, SALE_SORT } from './sale_mapping';

export class SaleQueryResource extends SaleQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<SaleQuery.Outcome> {
    const caller = { data: this.deps.data, user: session.currentUser };
    const ctx = queryContext(this.queryParams);
    const { rows, sum } = await filteredSales(caller, ctx);
    return this.outcome({ page: { ...paginate(ctx, rows, SALE_SORT, [{ field: 'at', desc: true }]), sum } });
  }
}
