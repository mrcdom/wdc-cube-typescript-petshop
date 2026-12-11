/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /sales` on the server: the query page, with the sum of the paid ones.
 */
import { SaleQuery } from 'petshop-shared-api';
import { queryPage } from '../../rest/params';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { filteredSales, SALE_SORT } from './sale_mapping';

export class SaleQueryResource extends SaleQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<SaleQuery.Outcome> {
    const caller = { repo: this.deps.repo, user: session.currentUser };
    const ctx = this.queryParams;
    const { rows, sum } = await filteredSales(caller, ctx);
    return this.outcome({ page: { ...queryPage(ctx, rows, SALE_SORT, [{ field: 'at', desc: true }]), sum } });
  }
}
